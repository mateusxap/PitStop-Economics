import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminPage } from './pages/AdminPage';
import { LandingHub } from './pages/LandingHub';
import { PlayerPage } from './pages/PlayerPage';
import { SpeakerPage } from './pages/SpeakerPage';
import { SplitDemoPage } from './pages/SplitDemoPage';
import { StagePage } from './pages/StagePage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingHub />} />
        <Route path="/demo" element={<SplitDemoPage />} />
        <Route path="/stage/:code" element={<StagePage />} />
        <Route path="/play/:code" element={<PlayerPage />} />
        <Route path="/speaker/:code" element={<SpeakerPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
