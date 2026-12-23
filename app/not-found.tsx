import Link from "next/link";
export default function NotFound() {
  return (
    <main className="notfound">
      <code>ORBIT / 404</code>
      <h1>Page not found</h1>
      <p>
        This link doesn’t lead to a workspace. Your demo changes are still in
        this browser.
      </p>
      <div className="tools">
        <Link className="primary" href="/">
          Open Demo
        </Link>
        <Link className="btn" href="/home">
          About Orbit
        </Link>
      </div>
    </main>
  );
}
