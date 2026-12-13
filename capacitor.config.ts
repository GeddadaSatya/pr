import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sovereign.expensetracker',
  appName: 'Personal Tracker',
  webDir: 'out',
  server: {
    url: 'https://satyapr.vercel.app',
    androidScheme: 'https',
    allowNavigation: ['satyapr.vercel.app', '*.supabase.co'],
  },
};

export default config;
