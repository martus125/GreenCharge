import type { ErrorRequestHandler } from 'express';

import { AppError } from '../utils/app-error.js';
import { ERROR_CODES } from '../types/error.types.js';
import { logUnexpectedError } from '../utils/log-error.js';

import type { ErrorResponse } from '../types/error.types.js';

function hasErrorType(error: unknown, type: string): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === type;
}

export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    const response: ErrorResponse = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details && {
          details: error.details,
        }),
      },
    };

    res.status(error.statusCode).json(response);
    return;
  }

  if (error instanceof URIError && 'status' in error && error.status === 400) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: 'The request URL contains an invalid parameter.',
      },
    });
    return;
  }

  if (hasErrorType(error, 'entity.parse.failed')) {
    res.status(400).json({
      error: {
        code: ERROR_CODES.INVALID_JSON,
        message: 'The request contains invalid JSON.',
      },
    });

    return;
  }

  if (hasErrorType(error, 'entity.too.large')) {
    res.status(413).json({
      error: {
        code: ERROR_CODES.PAYLOAD_TOO_LARGE,
        message: 'The request body is too large.',
      },
    });

    return;
  }

  if (hasErrorType(error, 'charset.unsupported') || hasErrorType(error, 'encoding.unsupported')) {
    res.status(415).json({
      error: {
        code: ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
        message: 'Unsupported request format.',
      },
    });

    return;
  }

  logUnexpectedError('Unexpected application error.', error);

  res.status(500).json({
    error: {
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred.',
    },
  });
};
