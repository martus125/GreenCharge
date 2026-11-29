import { getSessionToken } from '../utils/session.utils';

import type {
  ApiResponse,
  ApiErrorDetail,
} from '../types/api.types';

const API_URL = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:3000/api'
).replace(/\/+$/, '');

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
  ) {
    super(message);

    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  authenticated?: boolean;
  signal?: AbortSignal;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers({
    Accept: 'application/json',
  });

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (options.authenticated) {
    headers.set(
      'Authorization',
      `Bearer ${getSessionToken()}`,
    );
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to connect to GreenCharge. Please try again.',
    );
  }

  if (!response.ok) {
    const payload = await response
      .json()
      .catch(() => null);

    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ??
        'Something went wrong. Please try again.',
      payload?.error?.details,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const response = await request<ApiResponse<T>>(
    `/v1${path}`,
    options,
  );

  return response.data;
}

export async function apiDelete(
  path: string,
): Promise<void> {
  await request<void>(`/v1${path}`, {
    method: 'DELETE',
    authenticated: true,
  });
}

export interface HealthResponse {
  status: string;
  service: string;
  database: string;
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health');
}