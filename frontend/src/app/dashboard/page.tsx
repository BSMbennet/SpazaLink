import { redirect } from 'next/navigation';
import { BuyerDashboard } from '@/components/buyer/buyer-dashboard';
import { SellerDashboard } from '@/components/seller/seller-dashboard';
import { getAppContext } from '@/lib/app-context';

export default async function DashboardPage() {
  const app = await getAppContext();
  if (!app) redirect('/login');
  return app.role === 'seller' ? <SellerDashboard /> : <BuyerDashboard />;
}
