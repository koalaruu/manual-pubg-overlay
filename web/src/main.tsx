import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OVERLAY_IDS, type OverlayId } from '../../shared/types.ts';
import { AdminPage } from './admin/AdminPage.tsx';
import { connect } from './lib/live.ts';
import { OverlayPage } from './overlays/OverlayPage.tsx';
import './styles.css';

const overlayId = window.location.pathname.match(/^\/overlay\/([\w-]+)/)?.[1];
const isOverlay = overlayId !== undefined && OVERLAY_IDS.includes(overlayId as OverlayId);
if (!isOverlay) document.body.classList.add('admin');

connect(isOverlay ? (overlayId as OverlayId) : undefined);
createRoot(document.getElementById('root')!).render(
  <StrictMode>{isOverlay ? <OverlayPage id={overlayId as OverlayId} /> : <AdminPage />}</StrictMode>,
);
