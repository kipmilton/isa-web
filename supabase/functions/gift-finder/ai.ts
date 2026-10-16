import type { GiftAI } from './recommendations.ts';

export async function createGiftAI(supabase: any, env: (key: string) => string | undefined): Promise<GiftAI> {
  const { data, error } = await supabase.from('app_settings').select('key, value').in('key', ['search_model', 'active_ai_model']);
  if (error) throw new Error('Cannot load gift model settings');
  const settings = Object.fromEntries((data || []).map((row: any) => [row.key, row.value]));
  const selected = settings.search_model || settings.active_ai_model || 'gpt-4o-mini';
  const moonshot = ['kimi-k2', 'kimi-k2.5', 'kimi-k2.6', 'kimi-k2-thinking'].includes(selected);
  const deepseek = selected === 'deepseek-chat';
  if (!moonshot && !deepseek && !String(selected).startsWith('gpt-')) throw new Error('Unsupported gift model');
  const model = selected === 'kimi-k2' ? 'kimi-k2.5' : selected;
  const url = moonshot ? 'https://api.moonshot.ai/v1/chat/completions'
    : deepseek ? 'https://api.deepseek.com/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const key = moonshot ? env('MOONSHOT_API_KEY') : deepseek ? env('DEEPSEEK_API_KEY')
    : env('OPENAI_API_KEY') || env('VITE_OPENAI_API_KEY');
  if (!key) throw new Error('Gift AI provider is not configured');

  return async messages => {
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(25000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, messages, response_format: { type: 'json_object' },
        ...(moonshot || deepseek ? { max_tokens: 4000 } : { max_completion_tokens: 4000 }),
      }),
    });
    // Do not log provider payloads, recipient notes, or credentials.
    if (!response.ok) throw new Error(`Gift AI provider returned ${response.status}`);
    const body = await response.json();
    const choice = body.choices?.[0];
    if (choice?.finish_reason !== 'stop' || choice?.message?.refusal || typeof choice?.message?.content !== 'string') {
      throw new Error('Gift AI response was incomplete');
    }
    return JSON.parse(choice.message.content);
  };
}
