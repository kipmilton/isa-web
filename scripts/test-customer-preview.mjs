import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, mocks = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  vm.runInNewContext(outputText, { exports, console,
    window: { location: { pathname: '/dashboard' } },
    require(name) {
      if (!(name in mocks)) throw Error(`Unexpected dependency: ${name}`);
      return mocks[name];
    },
  });
  return exports;
}

const policy = load('src/config/waitlistMode.ts');

test('waitlist stays enabled and only named preview accounts bypass it', () => {
  assert.equal(policy.WAITLIST_MODE, true);
  for (const email of ['kipmilton71@gmail.com', 'sophia@gmail.com', 'maharaja@gmail.com', ' SOPHIA@GMAIL.COM ']) {
    assert.equal(policy.isCustomerPreviewUser(email), true);
    assert.equal(policy.isWaitlistBypassedUser({ user_type: 'customer' }, email), true);
  }
  for (const email of [undefined, null, '', 'customer@example.com', 'sophia@gmail.com.evil']) {
    assert.equal(policy.isCustomerPreviewUser(email), false);
    assert.equal(policy.isWaitlistBypassedUser({ user_type: 'customer' }, email), false);
  }
});

test('preview exception cannot grant admin, vendor or delivery route access', () => {
  assert.equal(policy.canPreviewCustomerRoute('kipmilton71@gmail.com', ['customer']), true);
  for (const roles of [[], ['admin'], ['vendor'], ['delivery'], ['admin', 'customer']]) {
    assert.equal(policy.canPreviewCustomerRoute('kipmilton71@gmail.com', roles), false);
  }
});

function guardHarness({ email, userType, roles, loading = false }) {
  const effects = [], states = [], navigations = [];
  let cursor = 0, cleared = 0;
  const user = email ? { id: 'signed-in-account', email } : null;
  const mocks = {
    react: { useEffect: fn => effects.push(fn), useState: initial => {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], value => { states[index] = value; }];
    } },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'react-router-dom': { useNavigate: () => (...args) => navigations.push(args) },
    '@/integrations/supabase/client': { supabase: {} },
    '@/hooks/useAuth': { useAuth: () => ({ user, loading }) },
    '@/contexts/UserProfileContext': { useUserProfile: () => ({ profile: userType ? { user_type: userType } : null, loading: false }) },
    '@/lib/navigationHistory': {
      getPreviousLocation: () => ({ pathname: '/waitlist', search: '', hash: '' }),
      clearPreviousLocation: () => { cleared++; },
    },
    '@/config/waitlistMode': policy,
    'lucide-react': { Loader2: 'Loader' },
    '@/components/GuestTeaser': { default: 'GuestTeaser' },
  };
  const Guard = load('src/components/auth/AuthGuard.tsx', mocks).default;
  Guard({ children: 'customer-screen', requireAuth: true, allowedUserTypes: roles });
  effects.forEach(effect => effect());
  return { states, navigations, get cleared() { return cleared; } };
}

test('allowlisted admin can preview customer routes without restoring stale waitlist history', () => {
  const result = guardHarness({ email: 'kipmilton71@gmail.com', userType: 'admin', roles: ['customer'] });
  assert.equal(result.states[1], true);
  assert.equal(result.states[0], false);
  assert.equal(result.cleared, 1);
  assert.equal(result.navigations.length, 0);
});

test('Sophia customer preview clears the saved waitlist destination', () => {
  const result = guardHarness({ email: 'sophia@gmail.com', userType: 'customer', roles: ['customer'] });
  assert.equal(result.cleared, 1);
  assert.equal(result.navigations.length, 0);
});

test('preview customer cannot enter admin-only routes', () => {
  const result = guardHarness({ email: 'sophia@gmail.com', userType: 'customer', roles: ['admin'] });
  assert.equal(result.navigations[0][0], '/');
});

test('unlisted admins still cannot enter customer-only routes', () => {
  const result = guardHarness({ email: 'other-admin@example.com', userType: 'admin', roles: ['customer'] });
  assert.equal(result.navigations[0][0], '/');
});

test('preview waits for authentication and guests cannot enter the dashboard', () => {
  const pending = guardHarness({ email: 'kipmilton71@gmail.com', userType: 'admin', roles: ['customer'], loading: true });
  assert.equal(pending.states[1], false);
  assert.equal(pending.cleared, 0);
  const guest = guardHarness({ roles: ['customer'] });
  assert.equal(guest.navigations[0][0], '/');
});

test('waitlist gate admits preview accounts before admin lookup, but still gates ordinary customers', async () => {
  for (const email of ['kipmilton71@gmail.com', 'sophia@gmail.com', 'customer@example.com']) {
    const states = [], effects = [];
    let cursor = 0, lookups = 0;
    const Guard = load('src/components/auth/WaitlistGuard.tsx', {
      react: { useEffect: fn => effects.push(fn), useState: initial => {
        const index = cursor++;
        if (!(index in states)) states[index] = initial;
        return [states[index], value => { states[index] = value; }];
      } },
      'react/jsx-runtime': { Fragment: 'Fragment', jsx: (type, props) => ({ type, props }) },
      'react-router-dom': { Navigate: 'Navigate', useLocation: () => ({ pathname: '/chat' }) },
      '@/hooks/useAuth': { useAuth: () => ({ user: { id: 'user-1', email }, loading: false }) },
      '@/integrations/supabase/client': { supabase: { from() { lookups++; throw Error('Unavailable role lookup'); } } },
      '@/lib/adminAccess': { getActiveAdminRoleForUser: async () => null },
      '@/config/waitlistMode': policy,
      'lucide-react': { Loader2: 'Loader' },
    }).default;
    Guard({ children: 'customer-screen' });
    effects.forEach(effect => effect());
    await Promise.resolve();
    cursor = 0;
    const result = Guard({ children: 'customer-screen' });
    if (email === 'customer@example.com') {
      assert.equal(result.type, 'Navigate');
      assert.equal(result.props.to, '/waitlist');
    } else {
      assert.equal(result.props.children, 'customer-screen');
      assert.equal(lookups, 0, 'preview should not depend on an admin lookup succeeding');
    }
  }
});
