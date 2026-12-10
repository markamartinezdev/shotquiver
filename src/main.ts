import { mount } from 'svelte'
import './app.css'
import './rounds.css'
import './theme.css'
import './journeys.css'
import './session.css'
import App from './App.svelte'

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
