"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { db, auth } from "../../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { collection, getDocs, query, where, doc, setDoc, getDoc } from "firebase/firestore";

export default function TeacherPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [config, setConfig] = useState<any>({ classes: [], subjects: [], classTeacherOf: "", name: "" });
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("ACADEMIC TERM 1");
  const [students, setStudents] = useState<any[]>([]);
  const [outOf, setOutOf] = useState(50);
  const [entryMode, setEntryMode] = useState<"academic" | "cocurricular">("academic");
  const [coCurricularMarks, setCoCurricularMarks] = useState<Record<string, any>>({});

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u?.email) {
        setUser(u);
        const snap = await getDoc(doc(db, "teachers", u.email.toLowerCase()));
        if (snap.exists()) {
          const d = snap.data();
          const combinedClasses = [...(d.classes || [])];
          if (d.classTeacherOf && !combinedClasses.includes(d.classTeacherOf)) {
            combinedClasses.push(d.classTeacherOf);
          }
          setConfig({
            ...d,
            classes: combinedClasses,
            classTeacherOf: d.classTeacherOf || "",
          });
          setSelectedClass(d.classes?.[0] || d.classTeacherOf || "");
          setSelectedSubject(d.subjects?.[0] || "");
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (entryMode === "cocurricular" && config.classTeacherOf) {
      setSelectedClass(config.classTeacherOf);
    } else if (entryMode === "academic" && config.classes.length > 0) {
      setSelectedClass(config.classes[0]);
    }
  }, [entryMode, config.classTeacherOf, config.classes]);

  useEffect(() => {
    if (!selectedClass) return;
    if (entryMode === "academic" && !selectedSubject) return;
    const load = async () => {
      try {
        const snap = await getDocs(query(collection(db, "students"), where("class", "==", selectedClass)));
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));
        setStudents(list);

        if (entryMode === "academic") {
          for (const s of list) {
            const mSnap = await getDoc(doc(db, "students", s.id, "marks", selectedSubject));
            if (mSnap.exists()) {
              const m = mSnap.data();
              ["t1", "m1", "t2", "m2", "exam"].forEach((f) => {
                const el = document.getElementById(`${f}-${s.id}`) as HTMLInputElement;
                if (el) el.value = m[f] !== undefined ? m[f] : "";
              });
            } else {
              ["t1", "m1", "t2", "m2", "exam"].forEach((f) => {
                const el = document.getElementById(`${f}-${s.id}`) as HTMLInputElement;
                if (el) el.value = "";
              });
            }
          }
        } else {
          const loadedCoCurricular: Record<string, any> = {};
          for (const s of list) {
            loadedCoCurricular[s.id] = {
              sport_p1: "",
              sport_p2: "",
              sport_total: 0,
              art_p1: "",
              art_p2: "",
              art_total: 0,
            };
            const sportSnap = await getDoc(doc(db, "students", s.id, "co_curricular", "sport"));
            if (sportSnap.exists()) {
              const data = sportSnap.data();
              loadedCoCurricular[s.id].sport_p1 = data.p1 !== undefined ? data.p1 : "";
              loadedCoCurricular[s.id].sport_p2 = data.p2 !== undefined ? data.p2 : "";
              loadedCoCurricular[s.id].sport_total = Number(data.p1 || 0) + Number(data.p2 || 0);
            }
            const artSnap = await getDoc(doc(db, "students", s.id, "co_curricular", "creative_art"));
            if (artSnap.exists()) {
              const data = artSnap.data();
              loadedCoCurricular[s.id].art_p1 = data.p1 !== undefined ? data.p1 : "";
              loadedCoCurricular[s.id].art_p2 = data.p2 !== undefined ? data.p2 : "";
              loadedCoCurricular[s.id].art_total = Number(data.p1 || 0) + Number(data.p2 || 0);
            }
          }
          setCoCurricularMarks(loadedCoCurricular);
        }
      } catch (err) {
        console.error(err);
      }
    };
    load();
  }, [selectedClass, selectedSubject, entryMode]);

  const saveAcademic = async (sid: string, field: string, val: string) => {
    if (!val) return;
    const target = selectedClass === "P6" ? 100 : 50;
    const final = Math.round((Number(val) / outOf) * target);
    await setDoc(doc(db, "students", sid, "marks", selectedSubject), { [field]: final }, { merge: true });
  };

  const saveCoCurricularField = async (
    studentId: string,
    activityType: "sport" | "creative_art",
    fieldPart: "p1" | "p2",
    rawValue: string
  ) => {
    const numVal = rawValue === "" ? "" : Number(rawValue);
    if (rawValue !== "" && (Number(rawValue) > 5 || Number(rawValue) < 0)) {
      alert(" ⚠️  Invalid Input! Marks must be between 0 and 5.");
      return;
    }
    setCoCurricularMarks((prev) => {
      const currentStudentData = prev[studentId] || {
        sport_p1: "",
        sport_p2: "",
        sport_total: 0,
        art_p1: "",
        art_p2: "",
        art_total: 0,
      };
      const updated = { ...currentStudentData };
      if (activityType === "sport") {
        if (fieldPart === "p1") updated.sport_p1 = rawValue;
        if (fieldPart === "p2") updated.sport_p2 = rawValue;
        updated.sport_total = Number(updated.sport_p1 || 0) + Number(updated.sport_p2 || 0);
      } else {
        if (fieldPart === "p1") updated.art_p1 = rawValue;
        if (fieldPart === "p2") updated.art_p2 = rawValue;
        updated.art_total = Number(updated.art_p1 || 0) + Number(updated.art_p2 || 0);
      }
      return { ...prev, [studentId]: updated };
    });
    const dbPayload = fieldPart === "p1" ? { p1: numVal } : { p2: numVal };
    await setDoc(doc(db, "students", studentId, "co_curricular", activityType), dbPayload, { merge: true });
  };

  const moveToNextStudentInput = (currentRowIndex: number, fieldKey: string) => {
    const nextStudent = students[currentRowIndex + 1];
    if (nextStudent) {
      document.getElementById(`${fieldKey}-${nextStudent.id}`)?.focus();
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-700 via-blue-700 to-sky-800 flex items-center justify-center p-10 font-black uppercase text-xs tracking-widest text-white">
        Checking credentials...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-700 via-blue-700 to-sky-800 font-sans text-xs pb-4">
      {/* Compact Top Bar with School Name, Motto & Teacher Info */}
      <div className="bg-sky-950/90 text-white px-5 py-2.5 flex flex-wrap justify-between items-center gap-3 shadow-md border-b border-sky-400/30">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
              NEW GENERATION SCHOOL
            </div>
            <div className="text-[9px] font-bold uppercase tracking-wide text-sky-200">
              Preparation, Praying, Politeness and Performance
            </div>
          </div>
          <div className="hidden sm:block h-7 w-px bg-sky-700" />
          <div>
            <div className="text-[9px] uppercase font-black text-sky-300 tracking-wider">
              ACTIVE INSTRUCTOR
            </div>
            <div className="text-sm font-black tracking-wide uppercase text-white">
              {config.name || "TEACHER PANEL"}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setEntryMode(entryMode === "academic" ? "cocurricular" : "academic")}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-black uppercase text-[10px] tracking-wider px-3 py-1.5 rounded-md shadow border border-emerald-400/50 transition-all cursor-pointer"
          >
            {entryMode === "academic" ? "🏆 Go to Co-Curricular" : "📖 Go to Academic Marks"}
          </button>

          {config.classTeacherOf && (
            <div className="flex items-center bg-sky-900/90 p-1 rounded-md border border-sky-600 gap-1">
              <button
                onClick={() =>
                  router.push(
                    `/reports/midterm?class=${config.classTeacherOf.toUpperCase()}&term=${selectedTerm.replace(/\s+/g, "")}`
                  )
                }
                className="bg-sky-600 hover:bg-sky-500 text-white font-black uppercase text-[10px] tracking-wider px-2.5 py-1 rounded transition-all cursor-pointer"
              >
                📊 MID-TERMS ({config.classTeacherOf})
              </button>

              <button
                onClick={() => router.push(`/reports/annual?class=${config.classTeacherOf.toUpperCase()}`)}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black uppercase text-[10px] tracking-wider px-2.5 py-1 rounded transition-all cursor-pointer"
              >
                🖨️ ANNUAL SHEETS ({config.classTeacherOf})
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 mt-3 space-y-3">
        {/* Compact Filter Bar */}
        <div className="bg-white/95 rounded-xl border border-sky-200 p-3 shadow-sm flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <label className="block text-[9px] font-black uppercase text-sky-800 tracking-wider mb-1">
              TARGET MATRIX STREAM
            </label>
            {entryMode === "academic" ? (
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full bg-white text-slate-900 font-black uppercase text-xs px-3 py-2 rounded-lg border-2 border-sky-900 outline-none"
              >
                {config.classes.map((c: string) => (
                  <option key={c} value={c}>
                    CLASS STREAM {c}
                  </option>
                ))}
              </select>
            ) : (
              <div className="w-full bg-sky-50 text-sky-950 font-black uppercase text-xs px-3 py-2 rounded-lg border-2 border-dashed border-sky-500">
                CO-CURRICULAR FIELD MATRIX — STREAM {config.classTeacherOf} ONLY
              </div>
            )}
          </div>

          {entryMode === "academic" && (
            <div className="flex-1">
              <label className="block text-[9px] font-black uppercase text-sky-800 tracking-wider mb-1">
                ASSIGNED COURSE SUBJECT
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full bg-white text-slate-900 font-black uppercase text-xs px-3 py-2 rounded-lg border-2 border-sky-900 outline-none"
              >
                {(config.subjects || []).map((s: string) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1">
            <label className="block text-[9px] font-black uppercase text-sky-800 tracking-wider mb-1">
              ASSESSMENT TARGET TERM
            </label>
            <select
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-full bg-white text-slate-900 font-black uppercase text-xs px-3 py-2 rounded-lg border-2 border-sky-900 outline-none"
            >
              <option value="ACADEMIC TERM 1">ACADEMIC TERM 1</option>
              <option value="ACADEMIC TERM 2">ACADEMIC TERM 2</option>
              <option value="ACADEMIC TERM 3">ACADEMIC TERM 3</option>
            </select>
          </div>
        </div>

        {/* Marks Table Card with Sticky Student Names & Compact Viewport Height */}
        <div className="bg-white/95 rounded-xl border-2 border-sky-950 p-3.5 shadow-md">
          <div className="flex justify-between items-center mb-2.5">
            <h2 className="text-sky-950 text-sm font-black uppercase tracking-wide">
              {entryMode === "academic" ? "MARKS GRADING DASHBOARD" : "CO-CURRICULAR SKILLS EVALUATION"}
            </h2>
            {entryMode === "academic" && (
              <div className="flex items-center gap-2">
                <span className="font-black text-[10px] uppercase text-sky-900">PAPER MAX:</span>
                <input
                  type="number"
                  value={outOf}
                  onChange={(e) => setOutOf(Number(e.target.value))}
                  className="w-16 text-slate-900 font-black p-1.5 text-center rounded-lg border-2 border-sky-900 text-xs"
                />
              </div>
            )}
          </div>

          <div className="border-2 border-sky-950 rounded-lg overflow-x-auto max-h-[62vh] overflow-y-auto">
            {entryMode === "academic" ? (
              <table className="w-full min-w-[780px] text-left border-collapse">
                <thead className="bg-sky-100 uppercase text-[10px] font-black text-sky-950 border-b-2 border-sky-950 sticky top-0 z-30">
                  <tr>
                    <th className="p-2.5 border-r border-sky-300 min-w-[220px] sticky left-0 z-40 bg-sky-100 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]">
                      STUDENT REGISTER ENTRY
                    </th>
                    {["TEST 1 (/50)", "MID 1 (/50)", "TEST 2 (/50)", "MID 2 (/50)", "FINAL EXAM (/50)"].map((h) => (
                      <th key={h} className="border-r border-sky-300 p-2 text-center min-w-[110px]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200">
                  {students.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-sky-50/80 transition-colors group">
                      <td className="p-2.5 font-black uppercase border-r border-sky-300 text-sky-950 bg-white group-hover:bg-sky-50 sticky left-0 z-20 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]">
                        {s.name}
                      </td>
                      {["t1", "m1", "t2", "m2", "exam"].map((f) => (
                        <td key={f} className="p-1.5 border-r border-sky-200">
                          <input
                            id={`${f}-${s.id}`}
                            type="number"
                            onBlur={(e) => saveAcademic(s.id, f, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                moveToNextStudentInput(idx, f);
                              }
                            }}
                            className="w-full max-w-[95px] mx-auto block p-1.5 text-center font-black rounded-lg border-2 border-sky-300 focus:border-sky-700 outline-none text-xs bg-white"
                            placeholder="0"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead className="bg-emerald-50 uppercase text-[10px] font-black text-slate-800 border-b-2 border-sky-950 sticky top-0 z-30">
                  <tr>
                    <th
                      rowSpan={2}
                      className="p-2.5 border-r border-sky-300 min-w-[220px] align-middle sticky left-0 z-40 bg-emerald-50 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]"
                    >
                      STUDENT REGISTER ENTRY
                    </th>
                    <th colSpan={3} className="border-r border-sky-300 p-2 text-center bg-green-100/80 tracking-wider font-black text-green-950">
                      SPORT ACTIVITIES
                    </th>
                    <th colSpan={3} className="p-2 text-center bg-teal-100/80 tracking-wider font-black text-teal-950">
                      CREATIVE ARTS
                    </th>
                  </tr>
                  <tr className="bg-sky-100 text-[9px] border-b-2 border-sky-950 text-sky-900">
                    <th className="border-r border-sky-300 p-1.5 text-center min-w-[85px]">Part 1 (/5)</th>
                    <th className="border-r border-sky-300 p-1.5 text-center min-w-[85px]">Part 2 (/5)</th>
                    <th className="border-r border-sky-300 p-1.5 text-center bg-green-100 font-black text-green-950 min-w-[85px]">
                      Total (/10)
                    </th>
                    <th className="border-r border-sky-300 p-1.5 text-center min-w-[85px]">Part 1 (/5)</th>
                    <th className="border-r border-sky-300 p-1.5 text-center min-w-[85px]">Part 2 (/5)</th>
                    <th className="p-1.5 text-center bg-teal-100 font-black text-teal-950 min-w-[85px]">Total (/10)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200">
                  {students.map((s, idx) => {
                    const currentMarks = coCurricularMarks[s.id] || {
                      sport_p1: "",
                      sport_p2: "",
                      sport_total: 0,
                      art_p1: "",
                      art_p2: "",
                      art_total: 0,
                    };
                    return (
                      <tr key={s.id} className="hover:bg-sky-50/60 transition-colors group">
                        <td className="p-2.5 font-black uppercase border-r border-sky-300 text-sky-950 bg-white group-hover:bg-sky-50 sticky left-0 z-20 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]">
                          {s.name}
                        </td>
                        <td className="p-1.5 border-r border-sky-200">
                          <input
                            id={`sport_p1-${s.id}`}
                            type="number"
                            min={0}
                            max={5}
                            value={currentMarks.sport_p1}
                            onChange={(e) => saveCoCurricularField(s.id, "sport", "p1", e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                moveToNextStudentInput(idx, "sport_p1");
                              }
                            }}
                            className="w-full max-w-[75px] mx-auto block p-1.5 text-center font-black rounded-lg border-2 border-sky-300 focus:border-sky-700 outline-none text-xs bg-white"
                            placeholder="/5"
                          />
                        </td>
                        <td className="p-1.5 border-r border-sky-200">
                          <input
                            id={`sport_p2-${s.id}`}
                            type="number"
                            min={0}
                            max={5}
                            value={currentMarks.sport_p2}
                            onChange={(e) => saveCoCurricularField(s.id, "sport", "p2", e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                moveToNextStudentInput(idx, "sport_p2");
                              }
                            }}
                            className="w-full max-w-[75px] mx-auto block p-1.5 text-center font-black rounded-lg border-2 border-sky-300 focus:border-sky-700 outline-none text-xs bg-white"
                            placeholder="/5"
                          />
                        </td>
                        <td className="p-2 text-center font-black bg-green-50 text-green-800 text-xs border-r border-sky-200">
                          {currentMarks.sport_total}
                        </td>
                        <td className="p-1.5 border-r border-sky-200">
                          <input
                            id={`art_p1-${s.id}`}
                            type="number"
                            min={0}
                            max={5}
                            value={currentMarks.art_p1}
                            onChange={(e) => saveCoCurricularField(s.id, "creative_art", "p1", e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                moveToNextStudentInput(idx, "art_p1");
                              }
                            }}
                            className="w-full max-w-[75px] mx-auto block p-1.5 text-center font-black rounded-lg border-2 border-sky-300 focus:border-sky-700 outline-none text-xs bg-white"
                            placeholder="/5"
                          />
                        </td>
                        <td className="p-1.5 border-r border-sky-200">
                          <input
                            id={`art_p2-${s.id}`}
                            type="number"
                            min={0}
                            max={5}
                            value={currentMarks.art_p2}
                            onChange={(e) => saveCoCurricularField(s.id, "creative_art", "p2", e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                moveToNextStudentInput(idx, "art_p2");
                              }
                            }}
                            className="w-full max-w-[75px] mx-auto block p-1.5 text-center font-black rounded-lg border-2 border-sky-300 focus:border-sky-700 outline-none text-xs bg-white"
                            placeholder="/5"
                          />
                        </td>
                        <td className="p-2 text-center font-black bg-teal-50 text-teal-800 text-xs">
                          {currentMarks.art_total}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}