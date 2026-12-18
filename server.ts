import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  advanceOrderStatus,
  createCustomer,
  createOrder,
  createPurchaseOrderForSupplier,
  executeStockTransaction,
  getWorkspacePayload,
  logCustomerFollowUp,
  registerEmployee,
  registerProduct,
  subscribeSse,
  updateAlertStatus,
  updateEmployeeCheckIn,
} from './server/store.ts';
import { askOperationalAnalyst, generateOperationalBriefing } from './server/ai.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // SSE live operations activity stream
  app.get('/api/events/:orgId', (req, res) => {
    const { orgId } = req.params;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ orgId, ts: new Date().toISOString() })}\n\n`);
    const unsubscribe = subscribeSse(orgId, res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // Workspace unified read endpoint
  app.get('/api/workspace/:orgId', (req, res) => {
    try {
      const payload = getWorkspacePayload(req.params.orgId);
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load workspace';
      res.status(500).json({ error: message });
    }
  });

  // Inventory atomic transaction engine
  app.post('/api/inventory/transactions', async (req, res) => {
    try {
      const {
        orgId,
        productId,
        type,
        quantity,
        targetWarehouseId,
        reason,
        referenceNumber,
        userName,
        idempotencyKey,
      } = req.body ?? {};
      if (!orgId || !productId || !type || quantity === undefined) {
        res.status(400).json({ error: 'Missing required transaction fields.' });
        return;
      }
      const result = await executeStockTransaction({
        orgId,
        productId,
        type,
        quantity: Number(quantity),
        targetWarehouseId,
        reason: String(reason || ''),
        referenceNumber: String(referenceNumber || ''),
        userName: String(userName || 'Claire Bennett'),
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      });
      res.json({ ...result, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stock transaction failed';
      res.status(400).json({ error: message });
    }
  });

  // Register new product
  app.post('/api/inventory/products', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.orgId || !body.name || !body.category || !body.warehouseId || !body.supplierId) {
        res.status(400).json({ error: 'Missing required product fields.' });
        return;
      }
      const product = await registerProduct(body);
      res.status(201).json({ product, workspace: getWorkspacePayload(body.orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Product creation failed';
      res.status(400).json({ error: message });
    }
  });

  // Workforce: register employee
  app.post('/api/workforce/employees', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.orgId || !body.name || !body.department || !body.designation) {
        res.status(400).json({ error: 'Missing required employee fields.' });
        return;
      }
      const employee = await registerEmployee(body);
      res.status(201).json({ employee, workspace: getWorkspacePayload(body.orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Employee registration failed';
      res.status(400).json({ error: message });
    }
  });

  // Workforce: check-in / attendance status
  app.post('/api/workforce/checkin', async (req, res) => {
    try {
      const { orgId, employeeId, checkInStatus, userName } = req.body ?? {};
      if (!orgId || !employeeId || !checkInStatus) {
        res.status(400).json({ error: 'Missing check-in parameters.' });
        return;
      }
      const employee = await updateEmployeeCheckIn({
        orgId,
        employeeId,
        checkInStatus,
        userName: userName || 'Claire Bennett',
      });
      res.json({ employee, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Check-in update failed';
      res.status(400).json({ error: message });
    }
  });

  // Orders & shipments
  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.orgId || !body.customerId || !body.productId || !body.quantity) {
        res.status(400).json({ error: 'Missing required order fields.' });
        return;
      }
      const order = await createOrder(body);
      res.status(201).json({ order, workspace: getWorkspacePayload(body.orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Order creation failed';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/orders/:orderId', async (req, res) => {
    try {
      const { orgId, status, shipmentStatus, userName } = req.body ?? {};
      if (!orgId || !status || !shipmentStatus) {
        res.status(400).json({ error: 'Missing order status fields.' });
        return;
      }
      const order = await advanceOrderStatus({
        orgId,
        orderId: req.params.orderId,
        status,
        shipmentStatus,
        userName: userName || 'Claire Bennett',
      });
      res.json({ order, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Order update failed';
      res.status(400).json({ error: message });
    }
  });

  // Customers & follow-ups
  app.post('/api/customers', async (req, res) => {
    try {
      const body = req.body ?? {};
      if (!body.orgId || !body.name || !body.industry) {
        res.status(400).json({ error: 'Missing customer fields.' });
        return;
      }
      const customer = await createCustomer(body);
      res.status(201).json({ customer, workspace: getWorkspacePayload(body.orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Customer registration failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/customers/:customerId/followup', async (req, res) => {
    try {
      const { orgId, nextFollowUpDays, userName } = req.body ?? {};
      if (!orgId) {
        res.status(400).json({ error: 'Missing organization ID.' });
        return;
      }
      const customer = await logCustomerFollowUp({
        orgId,
        customerId: req.params.customerId,
        nextFollowUpDays: Number(nextFollowUpDays || 7),
        userName: userName || 'Claire Bennett',
      });
      res.json({ customer, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Follow-up update failed';
      res.status(400).json({ error: message });
    }
  });

  // Suppliers: issue PO
  app.post('/api/suppliers/po', async (req, res) => {
    try {
      const { orgId, supplierId, productId, quantity, userName } = req.body ?? {};
      if (!orgId || !supplierId || !productId || !quantity) {
        res.status(400).json({ error: 'Missing purchase order fields.' });
        return;
      }
      const po = await createPurchaseOrderForSupplier({
        orgId,
        supplierId,
        productId,
        quantity: Number(quantity),
        userName: userName || 'Claire Bennett',
      });
      res.status(201).json({ ...po, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PO creation failed';
      res.status(400).json({ error: message });
    }
  });

  // Alerts: acknowledge or resolve
  app.patch('/api/alerts/:alertId', async (req, res) => {
    try {
      const { orgId, status, resolutionNote, userName } = req.body ?? {};
      if (!orgId || !status) {
        res.status(400).json({ error: 'Missing alert update fields.' });
        return;
      }
      const alert = await updateAlertStatus({
        orgId,
        alertId: req.params.alertId,
        status,
        resolutionNote,
        userName: userName || 'Claire Bennett',
      });
      res.json({ alert, workspace: getWorkspacePayload(orgId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Alert update failed';
      res.status(400).json({ error: message });
    }
  });

  // AI Operations Intelligence endpoints (server-side Gemini API)
  app.post('/api/ai/briefing', async (req, res) => {
    try {
      const { orgId } = req.body ?? {};
      if (!orgId) {
        res.status(400).json({ error: 'Missing organization ID.' });
        return;
      }
      const workspace = getWorkspacePayload(orgId);
      const briefing = await generateOperationalBriefing(workspace);
      res.json(briefing);
    } catch (err: unknown) {
      console.error('Gemini briefing error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to generate AI operational briefing.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/ask', async (req, res) => {
    try {
      const { orgId, question } = req.body ?? {};
      if (!orgId || !question || !String(question).trim()) {
        res.status(400).json({ error: 'Please enter an operational question.' });
        return;
      }
      const workspace = getWorkspacePayload(orgId);
      const result = await askOperationalAnalyst(workspace, String(question).trim());
      res.json(result);
    } catch (err: unknown) {
      console.error('Gemini Q&A error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to query AI operational analyst.';
      res.status(502).json({ error: message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXORA server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start NEXORA server:', err);
  process.exit(1);
});
