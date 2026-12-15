import { useEffect, useState } from "react";
import { db } from "../lib/firebase";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";

interface Score {
  id: string;
  package_name: string;
  security_score: number;
  risk_level: string;
  AnalysedBy: string;
}

const Scoreboard = () => {
  const [scores, setScores] = useState<Score[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, "scores"),
      orderBy("security_score", "desc"),
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: Score[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Score, "id">),
      }));

      setScores(data);
    });

    return () => unsubscribe();
  }, []);

    return (
    <div className="p-6">
      {/* Title */}
      <h1 className="text-3xl font-bold text-foreground mb-6 flex items-center gap-2">
        🔐 OS³ Security Analysis Dashboard
      </h1>

      {/* Container */}
      <div className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          {/* Header */}
          <thead>
            <tr className="bg-secondary text-muted-foreground uppercase tracking-wide text-xs">
              <th className="p-4 text-left">Package</th>
              <th className="p-4 text-center">Security Score</th>
              <th className="p-4 text-center">Risk Level</th>
              <th className="p-4 text-center">Analyzed By</th>
            </tr>
          </thead>

          {/* Body */}
          <tbody className="divide-y divide-border/50">
            {scores.map((s, index) => (
              <tr
                key={s.id}
                className={`hover:bg-secondary/50 transition ${
                  index === 0 ? "bg-primary/5" : ""
                }`}
              >
                {/* Package Name */}
                <td className="p-4 font-semibold text-foreground">{s.package_name}</td>

                {/* Security Score */}
                <td className="p-4 text-center font-bold text-neon-green text-lg">
                  {s.security_score}
                </td>

                {/* Risk Level */}
                <td
                  className={`p-4 text-center font-medium ${
                    s.risk_level === "High"
                      ? "text-neon-red"
                      : s.risk_level === "Medium"
                        ? "text-neon-yellow"
                        : "text-neon-green"
                  }`}
                >
                  {s.risk_level}
                </td>

                {/* Analysis Source */}
                <td className="p-4 text-center text-muted-foreground text-sm">
                  {s.AnalysedBy}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Scoreboard;
