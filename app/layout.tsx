import "@fontsource-variable/inter";
import "./style.css";
const domain =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const title = "Orbit — Interactive project management demo";
const description =
  "Try a project workspace with 80 sample tasks. Move cards, plan deadlines and explore team analytics without an account.";
export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      (domain ? "https://" + domain : "http://localhost:3000"),
  ),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: "Orbit",
    type: "website",
    images: [
      {
        url: "/orbit-preview.jpg",
        width: 1200,
        height: 630,
        alt: "Orbit demo workspace with project metrics and a task list",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/orbit-preview.jpg"],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
