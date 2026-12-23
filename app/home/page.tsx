"use client";
import Link from "next/link";
import { useState } from "react";
import { Logo, Tabs } from "../../components/ui";
import { Provider } from "../../lib/store";
import { Board } from "../../components/work";
import { Graph, Ring } from "../../components/overview";
import { Modal } from "../../components/forms";
import { useApp } from "../../lib/store";
import { ArrowRight, Users, Layers, ChartPie } from "lucide-react";
import { Rows } from "../../components/ui";
function Demo() {
  const a = useApp(),
    [view, s] = useState("Board"),
    list = a.tasks.filter((t, i) => i < 15 || i === 45);
  return (
    <section className="panel preview" id="preview">
      <header>
        <h3>{a.space.name}</h3>
        <Tabs items={["Board", "List", "Analytics"]} value={view} on={s} />
      </header>
      {view === "Board" ? (
        <Board list={list} />
      ) : view === "List" ? (
        <Rows list={list} />
      ) : (
        <div className="halves">
          <Graph list={a.tasks} />
          <Ring list={a.tasks} />
        </div>
      )}
      {a.modal && <Modal />}
    </section>
  );
}
export default function Home() {
  return (
    <div className="landing">
      <header>
        <Logo />
        <a href="#features">Features</a>
        <a href="#preview">Product</a>
        <a href="#faq">FAQ</a>
        <Link className="primary" href="/">
          Open Demo
        </Link>
      </header>
      <section className="hero">
        <h1>
          Keep every project
          <br />
          in orbit.
        </h1>
        <p>
          Explore a fictional design team’s workspace. Move tasks, adjust
          deadlines and track progress in this interactive portfolio demo.
        </p>
        <div className="tools">
          <Link className="primary" href="/">
            Open Demo <ArrowRight size={17} />
          </Link>
          <a href="#preview" className="btn">
            Try the board
          </a>
        </div>
      </section>
      <Provider>
        <Demo />
      </Provider>
      <section id="features">
        {[Layers, Users, ChartPie].map((I, i) => (
          <div key={i}>
            <I />
            <h2>{["Project planning", "Collaboration", "Analytics"][i]}</h2>
            <p>
              {
                [
                  "Drag a task to a new stage or open the timeline to adjust deadlines.",
                  "Assign work, mention a teammate and keep feedback next to the task.",
                  "Compare completions, open work and overdue tasks across projects.",
                ][i]
              }
            </p>
          </div>
        ))}
      </section>
      <section id="faq">
        <h2>FAQ</h2>
        {[
          "Can I try Orbit without an account?",
          "Where are demo changes saved?",
          "How can I take my data with me?",
        ].map((q, i) => (
          <details key={q}>
            <summary>{q}</summary>
            {
              [
                "Yes. Open Demo gives you an editable sample workspace.",
                "Changes stay in this browser. Select Demo mode to reset the sample workspace.",
                "Open a project and choose CSV to download the current task list.",
              ][i]
            }
          </details>
        ))}
      </section>
      <footer>
        <Logo />
        <Link href="/">Open Demo</Link>
        <a href="#faq">FAQ</a>
      </footer>
    </div>
  );
}
