import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from './lib/i18n';
import { HomePage } from './pages/HomePage';
import { ManagePage } from './pages/ManagePage';
import { ParticipantPage } from './pages/ParticipantPage';

export function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/manage/:adminToken" element={<ManagePage />} />
          <Route path="/p/:token" element={<ParticipantPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  );
}
