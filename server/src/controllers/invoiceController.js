import * as invoiceService from '../services/invoiceService.js';
import { Payment, AuditLog } from '../models/index.js';

export const createInvoice = async (req, res, next) => {
  try {
    const invoice = await invoiceService.createInvoice(req.businessId, req.body, req.user);
    res.status(201).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const getInvoices = async (req, res, next) => {
  try {
    const result = await invoiceService.listInvoices(req.businessId, req.query);
    res.status(200).json({ success: true, data: result.invoices, pagination: result.pagination });
  } catch (error) {
    next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await invoiceService.getInvoiceById(req.businessId, req.params.id);
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const updateInvoice = async (req, res, next) => {
  try {
    const invoice = await invoiceService.updateInvoiceDraft(req.businessId, req.params.id, req.body, req.user);
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const issueInvoice = async (req, res, next) => {
  try {
    const invoice = await invoiceService.issueInvoice(req.businessId, req.params.id, req.user);
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const voidInvoice = async (req, res, next) => {
  try {
    const invoice = await invoiceService.voidInvoice(req.businessId, req.params.id, req.body.reason, req.user);
    res.status(200).json({ success: true, data: invoice });
  } catch (error) {
    next(error);
  }
};

export const getInvoiceHistory = async (req, res, next) => {
  try {
    const [payments, auditLogs] = await Promise.all([
      Payment.find({ businessId: req.businessId, invoiceId: req.params.id })
        .populate('recordedBy', 'name')
        .sort({ createdAt: -1 }),
      AuditLog.find({ businessId: req.businessId, resourceId: req.params.id })
        .sort({ createdAt: -1 })
    ]);

    res.status(200).json({
      success: true,
      data: {
        payments,
        auditLogs
      }
    });
  } catch (error) {
    next(error);
  }
};
