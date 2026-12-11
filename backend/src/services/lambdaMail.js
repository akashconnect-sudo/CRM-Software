import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { env } from '../config/env.js';

let lambdaClient;
/** Skip Lambda for this process after hard auth/config failures (avoids multi-second OTP delays). */
let lambdaCircuitOpen = false;
let lambdaCircuitReason = '';

function getLambda() {
  if (!lambdaClient) {
    lambdaClient = new LambdaClient({
      region: env.awsRegion || 'us-east-1',
    });
  }
  return lambdaClient;
}

function isHardLambdaFailure(message) {
  const m = String(message || '').toLowerCase();
  return (
    m.includes('security token') ||
    (m.includes('invalid') && m.includes('token')) ||
    m.includes('expiredtoken') ||
    m.includes('could not load credentials') ||
    m.includes('missing credentials') ||
    m.includes('accessdeniedexception') ||
    m.includes('unrecognizedclientexception') ||
    m.includes('not authorized') ||
    m.includes('resourcenotfoundexception')
  );
}

export function isMailLambdaCircuitOpen() {
  return lambdaCircuitOpen;
}

export function resetMailLambdaCircuit() {
  lambdaCircuitOpen = false;
  lambdaCircuitReason = '';
}

/**
 * Invoke welcome-email Lambda for any transactional mail (OTP / WELCOME).
 * EC2 outbound SMTP to Gmail is often blocked — Lambda path is the reliable one.
 * Hard credential failures open a process circuit so OTP falls through to SMTP fast.
 */
function hasAwsCredentialsConfigured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID ||
    process.env.AWS_PROFILE ||
    process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI ||
    process.env.AWS_WEB_IDENTITY_TOKEN_FILE
  );
}

export async function invokeMailLambda(payload) {
  const functionName = env.welcomeEmailLambdaName;
  if (!functionName) {
    return { sent: false, error: 'WELCOME_EMAIL_LAMBDA_NAME_NOT_CONFIGURED' };
  }

  // Local/dev often has a Lambda name set but no AWS keys — skip straight to SMTP.
  if (!hasAwsCredentialsConfigured()) {
    return { sent: false, error: 'AWS_CREDENTIALS_MISSING', skip: true };
  }

  if (lambdaCircuitOpen) {
    return {
      sent: false,
      error: `LAMBDA_CIRCUIT_OPEN:${lambdaCircuitReason || 'previous failure'}`,
      circuitOpen: true,
    };
  }

  try {
    const out = await getLambda().send(
      new InvokeCommand({
        FunctionName: functionName,
        InvocationType: 'RequestResponse',
        Payload: Buffer.from(JSON.stringify(payload)),
      })
    );

    if (out.FunctionError) {
      const raw = out.Payload ? Buffer.from(out.Payload).toString('utf8') : out.FunctionError;
      const errText = `LAMBDA_ERROR:${String(raw).slice(0, 200)}`;
      if (isHardLambdaFailure(errText)) {
        lambdaCircuitOpen = true;
        lambdaCircuitReason = errText.slice(0, 120);
        console.warn('[Lambda mail] circuit open:', lambdaCircuitReason);
      }
      return { sent: false, error: errText };
    }

    let body = {};
    if (out.Payload) {
      try {
        body = JSON.parse(Buffer.from(out.Payload).toString('utf8'));
      } catch {
        body = {};
      }
    }

    if (body && typeof body.body === 'string') {
      try {
        body = JSON.parse(body.body);
      } catch {
        /* keep */
      }
    }

    if (body?.ok && body?.sent !== false) {
      console.log('[Lambda mail]', {
        type: payload.type || 'WELCOME',
        to: body.to || payload.to,
        provider: body.provider,
        messageId: body.messageId || null,
      });
      return {
        sent: true,
        provider: body.provider || 'lambda',
        messageId: body.messageId || null,
        to: body.to || payload.to,
      };
    }

    return {
      sent: false,
      error: String(body?.error || 'LAMBDA_SEND_FAILED').slice(0, 500),
    };
  } catch (err) {
    console.error('[Lambda mail invoke failed]', err.message);
    if (isHardLambdaFailure(err.message)) {
      lambdaCircuitOpen = true;
      lambdaCircuitReason = String(err.message || 'LAMBDA_INVOKE_FAILED').slice(0, 120);
      console.warn('[Lambda mail] circuit open:', lambdaCircuitReason);
    }
    return {
      sent: false,
      error: err.message || 'LAMBDA_INVOKE_FAILED',
      circuitOpen: lambdaCircuitOpen,
    };
  }
}
