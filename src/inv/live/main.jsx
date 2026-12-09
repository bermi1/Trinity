import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ErrorBoundary from '../../components/ErrorBoundary';
import Live from './Live';
import '../theme.css';
import './live.css';

createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><Live /></ErrorBoundary></StrictMode>);
