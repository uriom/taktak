import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import ListingPage from './pages/ListingPage';
import ItemPage from './pages/ItemPage';
import AddPage from './pages/AddPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FavoritesPage from './pages/FavoritesPage';
import MessagesPage from './pages/MessagesPage';
import AccountPage from './pages/AccountPage';
import SettingsPage from './pages/SettingsPage';
import MyAdsPage from './pages/MyAdsPage';
import WalletPage from './pages/WalletPage';
import HelpPage from './pages/HelpPage';
import NotFoundPage from './pages/NotFoundPage';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname, search]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/l" element={<ListingPage />} />
          <Route path="/l/:categorySlug" element={<ListingPage />} />
          <Route path="/l/:categorySlug/:subSlug" element={<ListingPage />} />
          <Route path="/item/:id" element={<ItemPage />} />
          <Route path="/add" element={<AddPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registration" element={<RegisterPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/account/settings/personal_info" element={<SettingsPage tab="personal" />} />
          <Route path="/account/settings/security" element={<SettingsPage tab="security" />} />
          <Route path="/account/settings/notifications" element={<SettingsPage tab="notifications" />} />
          <Route path="/account/my_ads/:status" element={<MyAdsPage />} />
          <Route path="/account/my_ads" element={<Navigate to="/account/my_ads/published" replace />} />
          <Route path="/account/wallet" element={<WalletPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/help/:topic" element={<HelpPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
