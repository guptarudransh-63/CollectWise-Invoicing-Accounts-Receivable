import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { initReminderCron } from './services/reminderService.js';

const PORT = process.env.PORT || 5001;

const startServer = async () => {
  try {
    await connectDB();
    
    // Initialize background cron jobs
    initReminderCron();

    app.listen(PORT, () => {
      console.log(`[CollectWise API] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
