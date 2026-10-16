import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/** Widget id from the Amazon Connect embed snippet (script id). */
const WIDGET_ID = 'e87bbfa1-d144-42cc-a03b-876187736488';

/**
 * Public JWT for the communications widget.
 * Amazon Connect verifies HS256 tokens signed with the widget security key.
 * Response shape matches the official authenticate callback: callback(data.data).
 */
export function connectChatToken(req, res) {
  const secret = env.connectChatSecurityKey;
  if (!secret) {
    return res.status(503).json({
      success: false,
      message: 'Connect chat security key is not configured',
    });
  }

  const now = Math.floor(Date.now() / 1000);
  const token = jwt.sign(
    {
      sub: env.connectChatWidgetId || WIDGET_ID,
      iat: now,
      exp: now + 9 * 60,
    },
    secret,
    { algorithm: 'HS256' }
  );

  res.json({ data: token });
}
