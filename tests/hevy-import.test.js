import { describe, expect, test } from "vitest";
import { parseHevy } from "../src/screens/DataTab.jsx";

const HEADER = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"';
const row = (title, start, ex, idx, kg, reps) => `"${title}","${start}","","","${ex}","","","${idx}","normal","${kg}","${reps}","","",""`;

describe("parseHevy (import CSV Hevy)", () => {
  test("regroupe les séries par séance et par exercice", () => {
    const csv = [
      HEADER,
      row("Push", "17 juin 2026, 16:56", "Bench Press (Barbell)", 0, 80, 8),
      row("Push", "17 juin 2026, 16:56", "Bench Press (Barbell)", 1, 85, 6),
      row("Legs", "19 juin 2026, 10:00", "Squat (Barbell)", 0, 100, 5),
    ].join("\n");
    const { sessions, unmatched } = parseHevy(csv);
    expect(unmatched).toEqual([]);
    expect(sessions).toHaveLength(2);
    const push = sessions.find((s) => s.name === "Push");
    expect(push.source).toBe("hevy");
    expect(push.exercises).toEqual([{ key: "bench", sets: [{ weight: "80", reps: "8" }, { weight: "85", reps: "6" }] }]);
    expect(new Date(push.date).getFullYear()).toBe(2026);
    expect(new Date(push.date).getMonth()).toBe(5); // juin
    expect(sessions.find((s) => s.name === "Legs").exercises[0].key).toBe("squat");
  });

  test("convertit les livres en kg (arrondi au 0,5 kg)", () => {
    const csv = ['"title","start_time","exercise_title","weight_lbs","reps"', '"A","1 janv. 2026, 10:00","Deadlift (Barbell)","225","5"'].join("\n");
    const { sessions } = parseHevy(csv);
    expect(sessions[0].exercises[0].sets[0]).toEqual({ weight: "102", reps: "5" }); // 225 lb ≈ 102,06 kg
  });

  test("liste les exercices non reconnus sans planter", () => {
    const csv = [HEADER, row("X", "1 janv. 2026, 10:00", "Exercice inventé", 0, 10, 10)].join("\n");
    const { sessions, unmatched } = parseHevy(csv);
    expect(sessions).toEqual([]);
    expect(unmatched).toEqual(["Exercice inventé"]);
  });

  test("gère les virgules et guillemets dans les champs, et les fins de ligne Windows", () => {
    const csv = [HEADER, row('Push, lourd ""PR""', "2 févr. 2026, 08:00", "Bench Press (Barbell)", 0, 90, 3)].join("\r\n");
    const { sessions } = parseHevy(csv);
    expect(sessions[0].name).toBe('Push, lourd "PR"');
  });

  test("fichier vide ou sans données", () => {
    expect(parseHevy("")).toEqual({ sessions: [], unmatched: [] });
    expect(parseHevy(HEADER)).toEqual({ sessions: [], unmatched: [] });
  });
});
