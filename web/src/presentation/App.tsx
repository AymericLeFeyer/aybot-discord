import { Navigate, Route, Routes } from 'react-router';
import { Layout } from '@/presentation/components/Layout';
import { ControlPage } from '@/presentation/pages/ControlPage';
import { JournalPage } from '@/presentation/pages/JournalPage';
import { SubscriptionsPage } from '@/presentation/pages/SubscriptionsPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ControlPage />} />
        <Route path="abonnements" element={<SubscriptionsPage />} />
        <Route path="journal" element={<JournalPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
