import type { ErrorEvent, Event } from '@sentry/react';
// Preserve diagnostic stacks, never arbitrary error text or application context.
export function sanitizeEvent(event: ErrorEvent): ErrorEvent | null {
  if (event.exception?.values?.some(e => e.type === 'AbortError' || /^(?:The operation was aborted|signal is aborted)/i.test(e.value || ''))) return null;
  delete event.user; delete event.request; delete event.breadcrumbs; delete event.extra;
  delete event.contexts; delete event.message; delete event.logentry;
  delete event.fingerprint; delete event.transaction;
  const tags = event.tags || {};
  event.tags = Object.fromEntries(Object.entries(tags).filter(([key, value]) =>
    (key === 'api_kind' && /^(api|auth|function|storage|database)$/.test(String(value))) ||
    (key === 'http_status' && /^(0|5\d\d)$/.test(String(value)))));
  for (const exception of event.exception?.values || []) {
    exception.value = 'Application error (details removed for privacy)';
    exception.type = /^(Error|TypeError|ReferenceError|RangeError|SyntaxError|URIError|EvalError)$/.test(exception.type || '') ? exception.type : 'Error';
    if (exception.mechanism) delete exception.mechanism.data;
    for (const frame of exception.stacktrace?.frames || []) {
      delete frame.vars; delete frame.pre_context; delete frame.post_context; delete frame.context_line;
      for (const key of ['filename', 'abs_path'] as const) {
        const clean = frame[key]?.split(/[?#]/)[0];
        frame[key] = clean?.includes('/assets/') ? clean : undefined;
      }
    }
  }
  return event;
}
export function sanitizeTransaction<T extends Event>(event: T): T {
  const trace = event.contexts?.trace;
  delete event.user; delete event.request; delete event.extra; delete event.contexts;
  delete event.breadcrumbs; delete event.tags;
  if (trace) event.contexts = { trace: { trace_id: trace.trace_id, span_id: trace.span_id, parent_span_id: trace.parent_span_id, op: 'myplug.operation', status: trace.status } };
  event.transaction = 'myplug-operation';
  for (const span of event.spans || []) { span.description = span.op; delete span.data; }
  return event;
}
