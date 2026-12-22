import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({root:'client',envDir:'..',base:process.env.VITE_DEMO?'./':'/',plugins:[react()],server:{proxy:{'/api':'http://localhost:5000'}}})
