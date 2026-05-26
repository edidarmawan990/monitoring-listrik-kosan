import './globals.css'

export const metadata = {
  title: 'Monitor Listrik Kosan',
  description: 'Sistem Monitoring Konsumsi Listrik Kosan Berbasis IoT',
}

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}
