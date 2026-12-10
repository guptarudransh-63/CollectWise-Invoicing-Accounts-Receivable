import * as reportService from '../services/reportService.js';

export const getOverview = async (req, res, next) => {
  try {
    const data = await reportService.getOverviewMetrics(req.businessId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getAging = async (req, res, next) => {
  try {
    const data = await reportService.getAgingReport(req.businessId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getCollections = async (req, res, next) => {
  try {
    const data = await reportService.getCollectionsTrend(req.businessId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const exportInvoices = async (req, res, next) => {
  try {
    const csvContent = await reportService.exportInvoicesCSV(req.businessId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="invoices_receivables_report.csv"');
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};
