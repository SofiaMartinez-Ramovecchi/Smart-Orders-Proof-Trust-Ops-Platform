import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AuthProvider } from '@/hooks/useAuth';
import { OrdersProvider } from '@/hooks/useOrders';
import { ToastProvider } from '@/components/Toast';
import { gateway } from '@/api';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider gateway={gateway}>
      <OrdersProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </OrdersProvider>
    </AuthProvider>
  </StrictMode>,
);
