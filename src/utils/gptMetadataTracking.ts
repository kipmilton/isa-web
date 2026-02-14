/**
 * GPT Metadata Tracking Service
 * This service provides utilities for tracking and saving GPT metadata during conversations
 * Used by the gpt-shopping function and other GPT integrations
 */

export interface GPTRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  max_tokens?: number;
  functions?: any[];
  [key: string]: any;
}

export interface GPTResponse {
  id?: string;
  object?: string;
  created?: number;
  model?: string;
  choices: Array<{
    message: {
      role: string;
      content: string;
      function_call?: {
        name: string;
        arguments: string;
      };
    };
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  [key: string]: any;
}

export interface GPTMetadata {
  request?: GPTRequest;
  response?: GPTResponse;
  model?: string;
  tokens?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  functionCalls?: Array<{
    name: string;
    arguments: any;
    timestamp?: string;
    result?: any;
    error?: string;
  }>;
  sqlQueries?: Array<{
    query: string;
    timestamp?: string;
    success?: boolean;
    error?: string;
  }>;
  sqlResults?: Array<{
    query: string;
    result?: any;
    error?: string | null;
    row_count?: number;
    timestamp?: string;
  }>;
  reasoning?: string;
  toolsUsed?: Array<{
    tool: string;
    input?: any;
    output?: any;
    error?: string;
    timestamp?: string;
  }>;
  errors?: any;
}

/**
 * Extract tokens from GPT response
 */
export function extractTokenUsage(gptResponse: GPTResponse) {
  return {
    prompt_tokens: gptResponse.usage?.prompt_tokens || 0,
    completion_tokens: gptResponse.usage?.completion_tokens || 0,
    total_tokens: gptResponse.usage?.total_tokens || 0,
  };
}

/**
 * Extract function calls from GPT response
 */
export function extractFunctionCalls(
  gptResponse: GPTResponse
): Array<{ name: string; arguments: any; timestamp?: string }> {
  const functionCalls = [];
  
  if (gptResponse.choices && gptResponse.choices.length > 0) {
    const message = gptResponse.choices[0].message;
    if (message.function_call) {
      functionCalls.push({
        name: message.function_call.name,
        arguments: tryParseJSON(message.function_call.arguments),
        timestamp: new Date().toISOString(),
      });
    }
  }
  
  return functionCalls;
}

/**
 * Helper to safely parse JSON
 */
export function tryParseJSON(str: string | object): any {
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}

/**
 * Track a SQL query execution
 */
export function trackSQLQuery(query: string, timestamp: string = new Date().toISOString()) {
  return {
    query,
    timestamp,
    success: true,
  };
}

/**
 * Track a SQL query result
 */
export function trackSQLResult(
  query: string,
  result: any,
  error?: string | null,
  timestamp: string = new Date().toISOString()
) {
  return {
    query,
    result: result || null,
    error: error || null,
    row_count: Array.isArray(result) ? result.length : 0,
    timestamp,
  };
}

/**
 * Track a tool usage
 */
export function trackToolUsage(
  tool: string,
  input?: any,
  output?: any,
  error?: string,
  timestamp: string = new Date().toISOString()
) {
  return {
    tool,
    input,
    output,
    error,
    timestamp,
  };
}

/**
 * Build comprehensive metadata object
 */
export function buildGPTMetadata(
  gptRequest: GPTRequest,
  gptResponse: GPTResponse,
  options?: {
    sqlQueries?: Array<{ query: string; timestamp?: string; success?: boolean }>;
    sqlResults?: Array<any>;
    functionCalls?: Array<any>;
    toolsUsed?: Array<any>;
    reasoning?: string;
    errors?: any;
  }
): GPTMetadata {
  const model = gptRequest.model || gptResponse.model;
  const tokens = extractTokenUsage(gptResponse);
  const functionCalls = extractFunctionCalls(gptResponse);

  return {
    request: gptRequest,
    response: gptResponse,
    model,
    tokens,
    functionCalls: functionCalls.length > 0 ? functionCalls : options?.functionCalls,
    sqlQueries: options?.sqlQueries,
    sqlResults: options?.sqlResults,
    reasoning: options?.reasoning || gptResponse.choices?.[0]?.message?.content,
    toolsUsed: options?.toolsUsed,
    errors: options?.errors,
  };
}
