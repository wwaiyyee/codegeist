import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import '@atlaskit/css-reset';
import App from './App';
import './styles.css';

void view.theme.enable().catch(() => {});
createRoot(document.getElementById('root')!).render(<App />);
