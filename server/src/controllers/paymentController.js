import * as paymentService from '../services/paymentService.js';

export const recordPayment = async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;

    const result = await paymentService.recordPayment({
      businessId: req.businessId,
      invoiceId: req.params.id,
      idempotencyKey,
      paymentData: req.body,
      user: req.user
    });

    if (result.isIdempotentReplay) {
      res.setHeader('X-Idempotent-Replay', 'true');
    }

    return res.status(result.statusCode).json({
      success: true,
      data: result.data,
      isIdempotentReplay: result.isIdempotentReplay
    });
  } catch (error) {
    next(error);
  }
};

export const reversePayment = async (req, res, next) => {
  try {
    const result = await paymentService.reversePayment(
      req.businessId,
      req.params.id,
      req.body.reason,
      req.user
    );
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getPayments = async (req, res, next) => {
  try {
    const result = await paymentService.listPayments(req.businessId, req.query);
    return res.status(200).json({
      success: true,
      data: result.payments,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentById = async (req, res, next) => {
  try {
    const result = await paymentService.getPaymentById(req.businessId, req.params.id);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
