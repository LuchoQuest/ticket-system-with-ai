import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getTickets,
  createTicket,
  getTicketById,
  updateTicket,
  addComment
} from './modules/tickets/controller.js';
import { getAuditLogs } from './modules/audit/controller.js';
import {
  chatWithAssistant,
  confirmAssistantAction,
  getAssistantHistory
} from './modules/assistant/controller.js';

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp', 'image/avif'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes (JPEG, PNG, GIF, WEBP, BMP, AVIF)'));
    }
  }
});

router.get('/tickets', getTickets);
router.post('/tickets', upload.single('image'), createTicket);
router.get('/tickets/:id', getTicketById);
router.patch('/tickets/:id', updateTicket);
router.post('/tickets/:id/comments', addComment);

router.get('/audit-logs', getAuditLogs);
router.get('/ai/history', getAssistantHistory);
router.post('/ai/chat', chatWithAssistant);
router.post('/ai/confirm', confirmAssistantAction);

export default router;
