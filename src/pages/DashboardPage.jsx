import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client.js";
import { Empty, ErrorNote, Loading } from "../components/States.jsx";
import { axisMoney, formatDay, formatPaise } from "../utils/format.js";

const forest = "#1f4a38";
const clay = "#8d4b1f";

function MoneyTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-card px-3 py-2 text-xs shadow-none">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((item) => (
        <p key={item.dataKey} style={{ color: item.color }}>
          {item.name}: {formatPaise(item.value)}
        </p>
      ))}
    </div>
  );
}

function DueList({ title, items, empty }) {
  return (
    <section className="card p-4">
      <h2 className="font-serif text-lg">{title}</h2>
      {items.length === 0 ? <p className="mt-3 text-sm text-ink/60">{empty}</p> : null}
      <ul className="mt-3 divide-y divide-line">
        {items.map((item) => (
          <li key={`${item.loanId}-${item.dueDate}-${item.amount}`} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div>
              <Link className="font-medium hover:underline" to={`/loans/${item.loanId}`}>{item.personName}</Link>
              <p className="text-ink/50">{formatDay(item.dueDate)}</p>
            </div>
            <span className="font-medium">{formatPaise(item.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function greetingName(user) {
  const raw = user?.name?.trim() || user?.email?.split("@")[0] || "there";
  return raw.split(/\s+/)[0];
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const user = queryClient.getQueryData(["me"])?.user;
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api("/api/dashboard") });
  if (dashboard.isLoading) return <Loading label="Adding up the book…" />;
  if (dashboard.isError) return <ErrorNote error={dashboard.error} onRetry={() => dashboard.refetch()} />;

  const data = dashboard.data;
  const hasLoans = data.loanCount > 0;
  // Work section paused for now. Will see this feature in some time.
  // const hasWork = data.jobCount > 0;
  const personChart = data.byPerson.map((person) => ({
    name: person.name.split(" ")[0],
    Lent: person.lentOutstanding,
    Borrowed: person.borrowedOutstanding,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl">Hello, {greetingName(user)} 👋</h1>
        <p className="mt-1 text-sm text-ink/60">Here’s what’s still out, and what’s coming due.</p>
      </div>

      {/* Work empty-state paused for now. Will see this feature in some time.
      {!hasLoans && !hasWork ? (
        <Empty
          title="Your book is empty"
          body="Add a person, then record a loan or a building job. Balances, interest, and wages you still owe will show up here."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link className="btn-primary" to="/loans/new">Record a loan</Link>
              <Link className="btn-ghost" to="/work/new">New job</Link>
            </div>
          }
        />
      ) : null}
      {hasWork && !hasLoans ? <WageCard data={data} /> : null}
      */}
      {!hasLoans ? (
        <Empty
          title="Your book is empty"
          body="Add a person, then record a loan. Balances, interest, and due dates will show up here."
          action={<Link className="btn-primary" to="/loans/new">Record a loan</Link>}
        />
      ) : null}
      {hasLoans ? (
        <>
          <section className="card p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.16em] text-ink/50">Net position</p>
            <p className={`mt-2 font-serif text-3xl ${data.netPosition >= 0 ? "text-forest" : "text-clay"}`}>
              {formatPaise(data.netPosition)}
            </p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink/70">
              Lent outstanding minus borrowed outstanding. A positive number means more is owed to you than you owe.
            </p>
          </section>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Lent outstanding" value={data.lentOutstanding} tone="text-forest" />
            <Stat label="Borrowed outstanding" value={data.borrowedOutstanding} tone="text-clay" />
            <Stat label="Interest earned" value={data.interestEarned} tone="text-forest" />
            <Stat label="Interest you owe" value={data.interestOwed} tone="text-clay" />
          </section>

          {/* Work wage card paused for now. Will see this feature in some time.
          {hasWork ? <WageCard data={data} /> : null}
          */}

          <section className="grid gap-3 lg:grid-cols-2">
            <DueList title="I will receive" items={data.upcomingReceive} empty="Nothing owed to you in the next 30 days." />
            <DueList title="I must pay" items={data.upcomingPay} empty="Nothing for you to pay in the next 30 days." />
          </section>

          <section className="card p-4">
            <h2 className="font-serif text-lg">Overdue</h2>
            {data.overdue.length === 0 ? <p className="mt-3 text-sm text-ink/60">Nothing is past its due date.</p> : null}
            <ul className="mt-3 divide-y divide-line">
              {data.overdue.map((item) => (
                <li key={`${item.loanId}-${item.dueDate}-${item.amount}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <Link className="font-medium hover:underline" to={`/loans/${item.loanId}`}>{item.personName}</Link>
                    <p className="text-ink/50">
                      {item.direction === "LENT" ? "They owe you" : "You owe them"} · due {formatDay(item.dueDate)}
                    </p>
                  </div>
                  <span className="font-medium text-rose">{formatPaise(item.amount)}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-3 xl:grid-cols-3">
            <ChartCard title="Monthly inflow and outflow" caption="Cash in the last 6 months. Inflow is money received on loans you gave. Outflow is money you paid on loans you took.">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.monthlyFlow}>
                  <CartesianGrid stroke="#e4dccf" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={axisMoney} tick={{ fontSize: 12 }} width={56} />
                  <Tooltip content={<MoneyTip />} />
                  <Legend />
                  <Bar dataKey="inflow" name="Inflow" fill={forest} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outflow" name="Outflow" fill={clay} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Outstanding by person" caption="Open balance still owed, split by direction.">
              {personChart.length === 0 ? <p className="text-sm text-ink/60">No open balances.</p> : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={personChart}>
                    <CartesianGrid stroke="#e4dccf" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={axisMoney} tick={{ fontSize: 12 }} width={56} />
                    <Tooltip content={<MoneyTip />} />
                    <Legend />
                    <Bar dataKey="Lent" fill={forest} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Borrowed" fill={clay} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
            <ChartCard title="Lent versus borrowed" caption="Share of outstanding balance.">
              {data.mix.lent + data.mix.borrowed === 0 ? (
                <p className="text-sm text-ink/60">Nothing is outstanding.</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Lent", value: data.mix.lent },
                        { name: "Borrowed", value: data.mix.borrowed },
                      ].filter((item) => item.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={84}
                    >
                      <Cell fill={forest} />
                      <Cell fill={clay} />
                    </Pie>
                    <Tooltip formatter={(value) => formatPaise(value)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </section>
        </>
      ) : null}
    </div>
  );
}

// Work wage card paused for now. Will see this feature in some time.
// function WageCard({ data }) {
//   const jobs = data.openJobCount === 1 ? "1 open job" : `${data.openJobCount} open jobs`;
//   return (
//     <section className="card flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
//       <div>
//         <p className="text-xs uppercase tracking-[0.16em] text-ink/50">Wages still to pay</p>
//         <p className="mt-2 font-serif text-3xl text-clay">{formatPaise(data.wagesOutstanding)}</p>
//         <p className="mt-2 text-sm text-ink/70">{jobs}. Money you owe for building work.</p>
//       </div>
//       <Link className="btn-primary" to="/work">Open work</Link>
//     </section>
//   );
// }

function Stat({ label, value, tone }) {
  return (
    <article className="card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-ink/50">{label}</p>
      <p className={`mt-2 font-serif text-xl ${tone}`}>{formatPaise(value)}</p>
    </article>
  );
}

function ChartCard({ title, caption, children }) {
  return (
    <article className="card p-4">
      <h2 className="font-serif text-lg">{title}</h2>
      <p className="mb-3 mt-1 text-xs leading-5 text-ink/55">{caption}</p>
      {children}
    </article>
  );
}
