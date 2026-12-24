import express from 'express';
import { readJsonFile, USERS_FILE } from '../lib/db.js';
import { getUserFromReq } from '../lib/security.js';

export function createSpotlightRouter(spotlight) {
  const router = express.Router();

  const requireUser = (req, res) => {
    const user = getUserFromReq(req, readJsonFile(USERS_FILE, {}));
    if (!user) { res.status(401).json({ error: 'Login diperlukan' }); return null; }
    return user;
  };

  router.get('/spotlight', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    res.json({ success: true, ...spotlight.forUser(user.username) });
  });

  router.post('/spotlight', express.json(), (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    spotlight.set(user.username, req.body);
    res.json({ success: true, ...spotlight.forUser(user.username) });
  });

  router.delete('/spotlight', (req, res) => {
    const user = requireUser(req, res);
    if (!user) return;
    spotlight.clear(user.username);
    res.json({ success: true });
  });

  return router;
}

export default createSpotlightRouter;
