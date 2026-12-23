import { Space, day, pc, Task } from "./model";
export function seed(): Space {
  const people = [
    "Alex Morgan",
    "Mia Chen",
    "James Wilson",
    "Sofia Brooks",
    "Noah Davis",
    "Lily Wong",
    "Evan Cole",
    "Nina Lopez",
  ].map((name, pic) => ({
    id: String(pic),
    pic,
    name,
    role:
      pic === 0
        ? "Owner"
        : pic === 1
          ? "Admin"
          : pic === 7
            ? "Viewer"
            : "Member",
  }));
  const projects = [
    "Website Redesign",
    "Mobile App",
    "Brand Identity",
    "API Integration",
  ].map((name, i) => ({
    name,
    id: String(i),
    color: pc[i],
    icon: i,
    archive: false,
    due: day(9 + i * 5),
    members: people
      .filter((_, j) => j === 0 || (j + i) % 3 !== 0)
      .map((x) => x.id),
    description: [
      "Refresh the studio website and improve discovery.",
      "Ship the first mobile experience.",
      "A consistent visual language for every channel.",
      "Connect customer data across products.",
    ][i],
  }));
  const names = [
    "Design new landing page",
    "Review onboarding flow",
    "Finalize color palette",
    "Update API documentation",
    "Create responsive layouts",
    "Test push notifications",
    "Prepare brand guidelines",
    "Build webhook handler",
    "Audit navigation",
    "Polish profile screen",
    "Export logo variations",
    "Validate API response",
    "Fix mobile header",
    "Plan beta release",
    "Update type scale",
    "Document error codes",
  ];
  const actions = [
    "Research",
    "Sketch",
    "Prototype",
    "Implement",
    "Review",
    "Test",
    "Refine",
    "Publish",
    "Audit",
    "Document",
    "Update",
    "Verify",
    "Plan",
    "Design",
    "Check",
    "Deliver",
  ];
  const topics = [
    "pricing page",
    "checkout flow",
    "social templates",
    "search endpoint",
  ];
  const tasks: Task[] = Array.from({ length: 80 }, (_, i) => {
    const p = i % 4,
      m = projects[p].members,
      state =
        i < 12
          ? [2, 1, 3, 2, 1, 2, 1, 0, 1, 2, 3, 1][i]
          : i < 44
            ? 4
            : i < 61
              ? 2
              : i < 69
                ? 3
                : i < 76
                  ? 1
                  : 0,
      person = i < 12 ? "0" : m[1 + (i % (m.length - 1))],
      planned = day(-1 - ((i * 13 + Math.floor((i * i) / 3)) % 30)),
      due = day(
        i < 6
          ? 0
          : i < 10
            ? i - 5
            : i < 12
              ? -2
              : i < 44
                ? -1 - ((i * 7) % 15)
                : i > 76
                  ? -3
                  : 1 + (i % 16),
      ),
      created = planned < due ? planned : due;
    return {
      id: "ORB-" + (180 - i),
      name: names[i] || actions[Math.floor(i / 4) - 4] + " " + topics[p],
      project: String(p),
      state,
      person,
      created,
      due,
      start: created < due ? created : due,
      completed:
        state === 4
          ? day(
              -(
                (i * 17 + Math.floor(i / 3)) %
                (day() === created
                  ? 1
                  : Math.round(
                      (Date.parse(day()) - Date.parse(created)) / 86400000,
                    ) + 1)
              ),
            )
          : "",
      author: "0",
      priority: [2, 1, 2, 0, 1, 3, 0][i % 7],
      description:
        projects[p].description + " Share the result with the team for review.",
      labels: [["Design", "Product", "Creative", "Engineering"][p]],
      subs: [
        { name: "Review requirements", done: state > 1 },
        { name: "Share final version", done: state === 4 },
      ],
      comments:
        i % 3
          ? []
          : [
              {
                text: "The updated specs are ready for review.",
                by: "1",
                at: new Date(Date.now() - 3600000).toISOString(),
              },
            ],
    };
  });
  return {
    id: "demo",
    name: "Nova Studio",
    logo: "",
    description: "Product design studio",
    version: 0,
    people,
    projects,
    tasks,
    logs: [
      "completed",
      "commented on",
      "started",
      "assigned",
      "updated",
      "reviewed",
      "created",
      "completed",
    ].map((v, i) => ({
      by: String((i + 1) % 7),
      target: tasks[[14, 0, 3, 4, 2, 6, 7, 12][i]].id,
      text: v + " " + tasks[[14, 0, 3, 4, 2, 6, 7, 12][i]].name,
      at: new Date(Date.now() - (5 + i * i * 14) * 60000).toISOString(),
    })),
  };
}
