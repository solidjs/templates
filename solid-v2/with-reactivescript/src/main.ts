import { createApp } from '@reactivescript/runtime';
import './App.css';
import main from './App.rx';

const app = createApp({ root: document.getElementById('app')! });
app.mount(main(app));
