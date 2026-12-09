import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';
import './rooms.css';
import './tavern.css';
import './game.css';
import './modern-arcade.css';
import './match.css';
import './entry.css';
import './discard.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

import './table-details.css';

import './mvp.css';

import './profile/profile.css';
import './game/tavern-scene.css';
import './game/table-ux.css';
