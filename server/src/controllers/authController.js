import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User, Business, BusinessSettings } from '../models/index.js';

export const register = async (req, res, next) => {
  try {
    const { businessName, name, email, password, currency = 'INR' } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: { code: 'USER_EXISTS', message: 'An account with this email already exists' }
      });
    }

    // Create Business
    const business = await Business.create({
      name: businessName,
      currency,
      invoicePrefix: 'INV-',
      nextInvoiceNumber: 1001
    });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Create Owner User
    const user = await User.create({
      businessId: business._id,
      name,
      email,
      passwordHash,
      role: 'OWNER'
    });

    // Create Default Business Settings
    await BusinessSettings.create({
      businessId: business._id,
      reminderSchedule: [
        { stage: 'BEFORE_DUE_3D', enabled: true, daysOffset: -3, subjectTemplate: 'Upcoming Due Date: Invoice {{invoiceNumber}}' },
        { stage: 'ON_DUE_DATE', enabled: true, daysOffset: 0, subjectTemplate: 'Due Today: Invoice {{invoiceNumber}}' },
        { stage: 'AFTER_DUE_3D', enabled: true, daysOffset: 3, subjectTemplate: 'Overdue Reminder: Invoice {{invoiceNumber}}' },
        { stage: 'AFTER_DUE_7D', enabled: true, daysOffset: 7, subjectTemplate: 'Second Overdue Notice: Invoice {{invoiceNumber}}' },
        { stage: 'AFTER_DUE_14D', enabled: true, daysOffset: 14, subjectTemplate: 'Urgent Overdue Notice: Invoice {{invoiceNumber}}' }
      ]
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, businessId: business._id, role: user.role },
      process.env.JWT_SECRET || 'collectwise_super_secret_jwt_key_interview_ready_2026',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Set secure HTTP-only cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.status(201).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        business: {
          id: business._id,
          name: business.name,
          currency: business.currency
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
      });
    }

    const business = await Business.findById(user.businessId);

    const token = jwt.sign(
      { userId: user._id, businessId: user.businessId, role: user.role },
      process.env.JWT_SECRET || 'collectwise_super_secret_jwt_key_interview_ready_2026',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        business: {
          id: business._id,
          name: business.name,
          currency: business.currency
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};

export const getCurrentUser = async (req, res) => {
  const business = await Business.findById(req.businessId);
  return res.status(200).json({
    success: true,
    data: {
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role
      },
      business: {
        id: business._id,
        name: business.name,
        currency: business.currency,
        invoicePrefix: business.invoicePrefix
      }
    }
  });
};
