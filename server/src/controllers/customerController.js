import * as customerService from '../services/customerService.js';
import { Invoice, Payment } from '../models/index.js';

export const createCustomer = async (req, res, next) => {
  try {
    const customer = await customerService.createCustomer(req.businessId, req.body, req.user);
    res.status(201).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

export const getCustomers = async (req, res, next) => {
  try {
    const result = await customerService.listCustomers(req.businessId, req.query);
    res.status(200).json({ success: true, data: result.customers, pagination: result.pagination });
  } catch (error) {
    next(error);
  }
};

export const getCustomerById = async (req, res, next) => {
  try {
    const customer = await customerService.getCustomerById(req.businessId, req.params.id);
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (req, res, next) => {
  try {
    const customer = await customerService.updateCustomer(req.businessId, req.params.id, req.body, req.user);
    res.status(200).json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

export const deactivateCustomer = async (req, res, next) => {
  try {
    const result = await customerService.deactivateCustomer(req.businessId, req.params.id, req.user);
    res.status(200).json({ success: true, data: result.customer, warning: result.warning });
  } catch (error) {
    next(error);
  }
};

export const getCustomerSummary = async (req, res, next) => {
  try {
    const summary = await customerService.getCustomerSummary(req.businessId, req.params.id);
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};

export const getCustomerInvoices = async (req, res, next) => {
  try {
    const invoices = await Invoice.find({ businessId: req.businessId, customerId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.status(200).json({ success: true, data: invoices });
  } catch (error) {
    next(error);
  }
};

export const getCustomerPayments = async (req, res, next) => {
  try {
    const payments = await Payment.find({ businessId: req.businessId, customerId: req.params.id })
      .populate('invoiceId', 'invoiceNumber totalAmountInPaisa')
      .sort({ paymentDate: -1 })
      .limit(50);
    res.status(200).json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
};
