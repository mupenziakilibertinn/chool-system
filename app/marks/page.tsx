"use client";
import { useState, useEffect, useRef } from "react";
import { db } from "../../lib/firebase";
import { collection, getDocs, doc, setDoc, query, where } from "firebase/firestore";
import { useRouter } from "next/navigation";

export default function MarksEntryPage() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState("");
  const [teacherData, setTeacherData] = useState<any>(null);
  const [selectedAlloc, setSelectedAlloc] = useState<any>(null);
  const [selectedTerm, setSelectedTerm] = useState("term1");
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [coCurricularMarks, setCoCurricularMarks] = useState<any>({});
  const [coCurricularLoading, setCoCurricularLoading] = useState(false);

  // References to input elements grid: inputsRef.current[studentIdx][cellKey]
  const inputsRef = useRef<Record<number, Record<string, HTMLInputElement | null>>>({});
  const coInputsRef = useRef<Record<number, Record<string, HTMLInputElement | null>>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedEmail = localStorage.getItem("teacherEmail");
      if (savedEmail) {
        setUserEmail(savedEmail.trim().toLowerCase());
        verifyTeacherPermission(savedEmail.trim().toLowerCase());
      } else {
        setAuthLoading(false);
      }
    }
  }, []);

  const verifyTeacherPermission = async (email: string) => {
    setAuthLoading(true);
    try {
      const tSnap = await getDocs(collection(db, "teachers"));
      const match = tSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .find((t: any) => t.email?.trim().toLowerCase() === email.trim().toLowerCase());
      if (match) {
        setTeacherData(match);
        if ((match as any).allocations && (match as any).allocations.length > 0) {
          setSelectedAlloc((match as any).allocations[0]);
        }
      } else {
        alert("🚫 ACCESS REJECTED: This email address is not permitted in your dashboard lists.");
        localStorage.removeItem("teacherEmail");
      }
    } catch (err) {
      console.error(err);
    }
    setAuthLoading(false);
  };

  useEffect(() => {
    if (selectedAlloc) {
      setValidationError(null);
      setStudents([]);
      setMarks({});
      setCoCurricularMarks({});
      fetchStudentRoster();
    }
  }, [selectedAlloc, selectedTerm]);

  const fetchStudentRoster = async () => {
    setLoading(true);
    try {
      const sSnap = await getDocs(query(collection(db, "students"), where("class", "==", selectedAlloc.class)));
      const sortedStudents = sSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as { name?: string; class?: string }) }))
        .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      setStudents(sortedStudents);

      let loadedMarks: any = {};
      let loadedCoCurricular: any = {};
      await Promise.all(
        sortedStudents.map(async (student) => {
          const mSnap = await getDocs(collection(db, "students", student.id, "marks"));
          mSnap.forEach((docSnap) => {
            if (docSnap.id === selectedAlloc.subject) {
              loadedMarks[student.id] = docSnap.data();
            }
            if (docSnap.id === "co_curricular") {
              loadedCoCurricular[student.id] = docSnap.data();
            }
          });
        })
      );
      setMarks(loadedMarks);
      setCoCurricularMarks(loadedCoCurricular);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const isFrench = selectedAlloc?.subject?.toUpperCase().trim() === "FRENCH";
  const isP6 = selectedAlloc?.class?.toUpperCase().trim() === "P6";
  const isFrenchP1P5 = isFrench && !isP6;

  const getCellConfiguration = (assessmentKey: string) => {
    const maxVal = isFrenchP1P5 ? 25 : 50;
    return {
      maxMarkValue: maxVal,
      maxMarkLabel: `/${maxVal}`,
      passMarkValue: maxVal / 2,
    };
  };

  const handleMarkChange = (studentId: string, assessmentKey: string, value: string) => {
    setValidationError(null);
    const { maxMarkValue } = getCellConfiguration(assessmentKey);
    if (value !== "") {
      const numValue = Number(value);
      if (numValue > maxMarkValue || numValue < 0) {
        setValidationError(`❌ ERROR: Maximum score limit for this section is ${maxMarkValue}. Please check values.`);
        return;
      }
    }
    setMarks((prev: any) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [`${selectedTerm}_${assessmentKey}`]: value,
      },
    }));
  };

  const handleCoCurricularChange = (studentId: string, activityKey: string, typeKey: string, value: string) => {
    setValidationError(null);
    if (value !== "") {
      const numValue = Number(value);
      if (numValue > 5 || numValue < 0) {
        setValidationError(`❌ ERROR: Maximum score limit for Co-Curricular sections is 5 marks.`);
        return;
      }
    }
    setCoCurricularMarks((prev: any) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [`${selectedTerm}_${activityKey}_${typeKey}`]: value,
      },
    }));
  };

  // Direct Key Matrix Handler using Direct Ref Focus
  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    studentIdx: number,
    cellKey: string,
    isCoCurricular = false
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const direction = e.shiftKey ? -1 : 1;
      const targetIdx = studentIdx + direction;
      if (targetIdx >= 0 && targetIdx < students.length) {
        const targetRefMap = isCoCurricular ? coInputsRef.current : inputsRef.current;
        const targetInput = targetRefMap[targetIdx]?.[cellKey];
        if (targetInput) {
          targetInput.focus();
          targetInput.select();
        }
      }
    }
  };

  const handleExcelPaste = (e: React.ClipboardEvent<HTMLInputElement>, studentIndex: number, assessmentKey: string) => {
    e.preventDefault();
    setValidationError(null);
    const { maxMarkValue } = getCellConfiguration(assessmentKey);
    const pastedData = e.clipboardData.getData("text");
    const rows = pastedData.split(/\r?\n/).map((row) => row.trim()).filter((row) => row !== "");
    if (rows.length > 0) {
      const hasBadValues = rows.some((val) => val !== "" && (Number(val) > maxMarkValue || Number(val) < 0));
      if (hasBadValues) {
        setValidationError(`🚫 PASTE BLOCKED: One or more values in your Excel column exceed the maximum limit of ${maxMarkValue} marks!`);
        return;
      }
      const updatedMarks = { ...marks };
      rows.forEach((value, offset) => {
        const targetStudent = students[studentIndex + offset];
        if (targetStudent) {
          updatedMarks[targetStudent.id] = {
            ...updatedMarks[targetStudent.id],
            [`${selectedTerm}_${assessmentKey}`]: value,
          };
        }
      });
      setMarks(updatedMarks);
    }
  };

  const handleCoCurricularExcelPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    studentIndex: number,
    activityKey: string,
    typeKey: string
  ) => {
    e.preventDefault();
    setValidationError(null);
    const pastedData = e.clipboardData.getData("text");
    const rows = pastedData.split(/\r?\n/).map((row) => row.trim()).filter((row) => row !== "");
    if (rows.length > 0) {
      const hasBadValues = rows.some((val) => val !== "" && (Number(val) > 5 || Number(val) < 0));
      if (hasBadValues) {
        setValidationError(`🚫 PASTE BLOCKED: One or more values inside your Co-Curricular column exceeds the maximum allowed threshold of 5 marks.`);
        return;
      }
      const updatedCoMarks = { ...coCurricularMarks };
      const storageKey = `${selectedTerm}_${activityKey}_${typeKey}`;
      rows.forEach((value, offset) => {
        const targetStudent = students[studentIndex + offset];
        if (targetStudent) {
          updatedCoMarks[targetStudent.id] = {
            ...updatedCoMarks[targetStudent.id],
            [storageKey]: value,
          };
        }
      });
      setCoCurricularMarks(updatedCoMarks);
    }
  };

  const handleColumnAction = async (assessmentKey: string, actionType: "copy" | "cut" | "clear") => {
    setValidationError(null);
    const targetScores = students.map((student) => {
      const score = marks[student.id]?.[`${selectedTerm}_${assessmentKey}`];
      return score !== undefined && score !== null ? String(score) : "";
    });
    const columnText = targetScores.join("\n");
    if (actionType === "copy" || actionType === "cut") {
      try {
        await navigator.clipboard.writeText(columnText);
        alert(`📋 Column marks successfully ${actionType === "cut" ? "cut" : "copied"} to your clipboard!`);
      } catch (err) {
        alert("Clipboard action failed.");
        return;
      }
    }
    if (actionType === "cut" || actionType === "clear") {
      const updatedMarks = { ...marks };
      students.forEach((student) => {
        updatedMarks[student.id] = {
          ...updatedMarks[student.id],
          [`${selectedTerm}_${assessmentKey}`]: "",
        };
      });
      setMarks(updatedMarks);
    }
  };

  const handleCoCurricularColumnAction = async (
    activityKey: string,
    typeKey: string,
    label: string,
    actionType: "copy" | "cut" | "clear"
  ) => {
    setValidationError(null);
    const storageKey = `${selectedTerm}_${activityKey}_${typeKey}`;
    const targetScores = students.map((student) => {
      const score = coCurricularMarks[student.id]?.[storageKey];
      return score !== undefined && score !== null ? String(score) : "";
    });
    const columnText = targetScores.join("\n");
    if (actionType === "copy" || actionType === "cut") {
      try {
        await navigator.clipboard.writeText(columnText);
        alert(`📋 Co-Curricular column [${label}] successfully ${actionType === "cut" ? "cut" : "copied"}!`);
      } catch (err) {
        alert("Clipboard action failed.");
        return;
      }
    }
    if (actionType === "cut" || actionType === "clear") {
      const updatedCoMarks = { ...coCurricularMarks };
      students.forEach((student) => {
        updatedCoMarks[student.id] = {
          ...updatedCoMarks[student.id],
          [storageKey]: "",
        };
      });
      setCoCurricularMarks(updatedCoMarks);
    }
  };

  const getAssessmentMetrics = (assessmentKey: string) => {
    const { maxMarkValue, passMarkValue } = getCellConfiguration(assessmentKey);
    let totals = 0;
    let counted = 0;
    let passes = 0;
    let high = -1;
    let low = maxMarkValue + 1;
    students.forEach((s) => {
      const markStr = marks[s.id]?.[`${selectedTerm}_${assessmentKey}`];
      if (markStr !== undefined && markStr !== null && markStr !== "") {
        const val = Number(markStr);
        totals += val;
        counted++;
        if (val >= passMarkValue) passes++;
        if (val > high) high = val;
        if (val < low) low = val;
      }
    });
    return {
      avg: counted > 0 ? (totals / counted).toFixed(1) : "-",
      passRate: counted > 0 ? ((passes / counted) * 100).toFixed(0) : "-",
      highest: high !== -1 ? high : "-",
      lowest: low !== maxMarkValue + 1 ? low : "-",
      totalCounted: counted,
    };
  };

  const handleSaveMarks = async () => {
    if (validationError) {
      alert("⚠️ Cannot save marks sheet while configuration errors are present on screen.");
      return;
    }
    setLoading(true);
    try {
      await Promise.all(
        students.map(async (student) => {
          const studentMarkData = marks[student.id] || {};
          const docRef = doc(db, "students", student.id, "marks", selectedAlloc.subject);
          await setDoc(docRef, studentMarkData, { merge: true });
        })
      );
      alert("✅ MARKS PORTAL SAVED SUCCESSFULLY!");
    } catch (err) {
      alert("Failed to save marks.");
    }
    setLoading(false);
  };

  const handleSaveCoCurricular = async () => {
    if (validationError) {
      alert("⚠️ Fix validation errors before saving.");
      return;
    }
    setCoCurricularLoading(true);
    try {
      await Promise.all(
        students.map(async (student) => {
          const studentCoData = coCurricularMarks[student.id] || {};
          const docRef = doc(db, "students", student.id, "marks", "co_curricular");
          await setDoc(docRef, studentCoData, { merge: true });
        })
      );
      alert("🌟 CO-CURRICULAR ASSESSMENTS SAVED!");
    } catch (err) {
      alert("Failed to save co-curricular metrics.");
    }
    setCoCurricularLoading(false);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-700 via-blue-700 to-sky-800 flex items-center justify-center p-10 text-center font-black text-white text-xs uppercase tracking-wider">
        Verifying Instructor Record...
      </div>
    );
  }

  if (!teacherData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-700 via-blue-700 to-sky-800 flex items-center justify-center p-4 text-xs font-black text-gray-700">
        <div className="bg-white p-6 rounded-2xl border-2 border-sky-900 max-w-sm w-full space-y-4 shadow-lg">
          <div className="text-center space-y-1 border-b pb-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">
              NEW GENERATION SCHOOL
            </div>
            <div className="text-[9px] font-bold uppercase text-sky-800">
              Preparation, Praying, Politeness and Performance
            </div>
            <div className="uppercase text-blue-950 font-black tracking-wider pt-1">
              NGS Teacher System Login
            </div>
          </div>
          <div>
            <label className="block mb-1 text-[9px] text-gray-500 uppercase">Registered Work Email</label>
            <input
              type="email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="teacher@example.com"
              className="w-full border-2 p-3 rounded-xl font-bold lowercase"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (userEmail) {
                localStorage.setItem("teacherEmail", userEmail.trim().toLowerCase());
                verifyTeacherPermission(userEmail.trim().toLowerCase());
              }
            }}
            className="w-full bg-blue-900 hover:bg-blue-950 text-white py-3 rounded-xl uppercase tracking-wider text-[10px] transition-colors cursor-pointer"
          >
            Access My Marks Sheet
          </button>
        </div>
      </div>
    );
  }

  const assessmentsList = ["t1", "m1", "t2", "m2", "exam"];
  const assessmentLabels: Record<string, string> = {
    t1: "TEST 1",
    m1: "MID 1",
    t2: "TEST 2",
    m2: "MID 2",
    exam: "FINAL EXAM",
  };
  const isDesignatedClassTeacher = selectedAlloc && teacherData.classTeacherOf === selectedAlloc.class;

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-700 via-blue-700 to-sky-800 text-xs font-sans pb-16 text-gray-800">
      {/* Top Bar with School Name, Motto & Teacher Controls */}
      <div className="bg-sky-950/95 text-white px-4 py-2.5 font-black shadow-md border-b border-sky-400/30">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div>
              <span className="text-[10px] text-amber-300 uppercase block tracking-wider">
                NEW GENERATION SCHOOL
              </span>
              <span className="text-[9px] text-sky-200 font-bold uppercase block tracking-wide">
                Preparation, Praying, Politeness and Performance
              </span>
            </div>
            <div className="hidden sm:block h-7 w-px bg-sky-700" />
            <div>
              <span className="text-[9px] text-sky-300 uppercase block tracking-wider">ACTIVE INSTRUCTOR</span>
              <h1 className="text-sm uppercase tracking-wide text-white">{teacherData.name}</h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {teacherData.classTeacherOf && (
              <button
                type="button"
                onClick={() => router.push(`/reports?class=${teacherData.classTeacherOf}`)}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 px-3 py-1.5 rounded-lg uppercase text-[9px] tracking-wider transition-all cursor-pointer"
              >
                Observe My Class Reports (Stream {teacherData.classTeacherOf})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("teacherEmail");
                window.location.reload();
              }}
              className="bg-rose-700 hover:bg-rose-800 text-white px-3 py-1.5 rounded-lg uppercase text-[9px] transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 mt-3 space-y-4">
        {/* Stream & Term Selectors */}
        <div className="bg-white/95 border-2 border-sky-900 p-3 rounded-2xl shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3 font-black">
          <div>
            <label className="block text-[9px] text-sky-900 uppercase mb-1">Target Matrix Stream</label>
            <select
              value={selectedAlloc ? JSON.stringify(selectedAlloc) : ""}
              onChange={(e) => setSelectedAlloc(JSON.parse(e.target.value))}
              className="w-full p-2 bg-white border-2 border-sky-900 rounded-xl font-black uppercase text-xs outline-none"
            >
              {teacherData.allocations?.map((a: any, index: number) => (
                <option key={index} value={JSON.stringify(a)}>
                  Class Stream {a.class} — {a.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[9px] text-sky-900 uppercase mb-1">Assessment Target Term</label>
            <select
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-full p-2 bg-white border-2 border-sky-900 rounded-xl font-black uppercase text-xs outline-none"
            >
              <option value="term1">Academic Term 1</option>
              <option value="term2">Academic Term 2</option>
              <option value="term3">Academic Term 3</option>
            </select>
          </div>
        </div>

        {selectedAlloc && (
          <div className="bg-white/95 border-2 border-sky-950 rounded-2xl shadow-md p-3.5 sm:p-4 space-y-3">
            <div className="flex justify-between items-center border-b border-sky-200 pb-2 gap-3 flex-wrap">
              <div>
                <h2 className="font-black text-blue-950 uppercase text-xs">
                  MARKS GRADING DASHBOARD ({students.length} STUDENTS)
                </h2>
                <p className="text-[9px] text-sky-800 font-bold uppercase tracking-wider mt-0.5">
                  Stream {selectedAlloc.class} Level • {selectedAlloc.subject}
                </p>
                <p className="text-[9px] text-emerald-700 font-bold uppercase">
                  💡 Press Enter to move down, Shift + Enter to move up!
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveMarks}
                disabled={loading || !!validationError}
                className={`font-black text-[10px] uppercase px-4 py-2 rounded-xl transition-all shadow text-white cursor-pointer ${
                  validationError ? "bg-gray-400 cursor-not-allowed" : "bg-emerald-700 hover:bg-emerald-800"
                }`}
              >
                {loading ? "SAVING..." : "COMMIT & LOCK TERM MARKS 💾"}
              </button>
            </div>

            {validationError && (
              <div className="bg-rose-50 border-2 border-rose-300 p-3 rounded-xl font-black text-rose-700 text-xs uppercase tracking-wide">
                {validationError}
              </div>
            )}

            {/* Full student list visible; horizontal scroll keeps names pinned on left */}
            <div className="overflow-x-auto border-2 border-black rounded-lg">
              <table className="w-full text-center border-collapse font-black text-xs min-w-[760px]">
                <thead className="bg-sky-100 border-b-2 border-black uppercase text-[9px] tracking-wider">
                  <tr>
                    <th className="p-2.5 text-left min-w-[220px] w-[25%] border-r border-black align-middle sticky left-0 z-20 bg-sky-100 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.3)]">
                      STUDENT REGISTER ENTRY
                    </th>
                    {assessmentsList.map((key) => {
                      const { maxMarkLabel: currentLabel } = getCellConfiguration(key);
                      return (
                        <th key={key} className="p-2 border-r border-black min-w-[115px] w-[15%]">
                          <div className="text-gray-900 text-[10px]">
                            {assessmentLabels[key]} ({currentLabel})
                          </div>
                          <div className="flex items-center justify-center gap-1 mt-1 font-bold text-[8px] tracking-tight">
                            <button
                              type="button"
                              onClick={() => handleColumnAction(key, "copy")}
                              className="bg-blue-50 border border-blue-200 text-blue-700 px-1.5 py-0.5 rounded hover:bg-blue-100 transition-colors cursor-pointer"
                            >
                              COPY
                            </button>
                            <button
                              type="button"
                              onClick={() => handleColumnAction(key, "cut")}
                              className="bg-amber-50 border border-amber-200 text-amber-700 px-1.5 py-0.5 rounded hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              CUT
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Wipe out all marks entries inside ${assessmentLabels[key]}?`)) {
                                  handleColumnAction(key, "clear");
                                }
                              }}
                              className="bg-rose-50 border border-rose-200 text-rose-700 px-1 py-0.5 rounded hover:bg-rose-100 transition-colors cursor-pointer"
                            >
                              CLEAR
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, idx) => {
                    const studentRecord = marks[student.id] || {};
                    return (
                      <tr key={student.id} className="border-b border-black font-bold h-11 text-gray-900 hover:bg-sky-50/60 group">
                        <td className="p-2.5 text-left font-black uppercase text-blue-950 border-r border-black bg-white group-hover:bg-sky-50 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]">
                          {student.name}
                        </td>
                        {assessmentsList.map((key) => {
                          const rawVal = studentRecord[`${selectedTerm}_${key}`];
                          const hasMark = rawVal !== undefined && rawVal !== null && rawVal !== "";
                          const currentVal = Number(rawVal ?? 0);
                          const { maxMarkValue: dynamicMax, passMarkValue: dynamicPass } = getCellConfiguration(key);
                          const isInvalid = hasMark && (currentVal > dynamicMax || currentVal < 0);
                          const isFailing = hasMark && !isInvalid && currentVal < dynamicPass;
                          return (
                            <td key={key} className="p-1.5 border-r border-black">
                              <input
                                type="number"
                                min={0}
                                max={dynamicMax}
                                value={rawVal ?? ""}
                                ref={(el) => {
                                  if (!inputsRef.current[idx]) inputsRef.current[idx] = {};
                                  inputsRef.current[idx][key] = el;
                                }}
                                onChange={(e) => handleMarkChange(student.id, key, e.target.value)}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, key, false)}
                                onPaste={(e) => handleExcelPaste(e, idx, key)}
                                className={`w-16 border-2 p-1 text-center font-black rounded-lg transition-all ${
                                  isInvalid
                                    ? "bg-rose-100 border-rose-600 text-rose-700"
                                    : isFailing
                                    ? "bg-amber-50 border-amber-400 text-amber-700 font-extrabold shadow-inner"
                                    : "bg-white border-gray-300 text-gray-900"
                                }`}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                  <tr className="bg-blue-50/70 text-[9px] font-black tracking-wide text-blue-950 border-t-2 border-black h-14">
                    <td className="p-2.5 text-left font-black uppercase bg-blue-900 text-white border-r border-black sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.3)]">
                      📊 COHORT LIVE INSIGHTS SUMMARY
                    </td>
                    {assessmentsList.map((key) => {
                      const stats = getAssessmentMetrics(key);
                      return (
                        <td
                          key={key}
                          className="p-1.5 border-r border-black text-center align-middle space-y-0.5 text-[8px] leading-tight font-extrabold"
                        >
                          {stats.totalCounted > 0 ? (
                            <>
                              <div className="text-blue-700">
                                AVG: <span className="text-xs text-gray-900 font-black">{stats.avg}%</span>
                              </div>
                              <div className="text-emerald-700">
                                PASS: <span className="text-gray-900">{stats.passRate}%</span>
                              </div>
                              <div className="text-gray-500">
                                RANGE:{" "}
                                <span className="text-gray-900">
                                  {stats.lowest} — {stats.highest}
                                </span>
                              </div>
                            </>
                          ) : (
                            <span className="text-gray-400 uppercase italic">NO ENTRIES</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Co-Curricular Table Panel */}
        {selectedAlloc && (
          <div className="bg-white/95 border-2 border-sky-950 rounded-2xl shadow-md p-3.5 sm:p-4 space-y-3">
            <div className="flex justify-between items-center border-b border-sky-200 pb-2 gap-3 flex-wrap">
              <div>
                <h2 className="font-black text-neutral-900 uppercase text-xs flex items-center gap-1.5">
                  🌟 CO-CURRICULAR RESPONSIBILITY WORKSPACE ({students.length} STUDENTS)
                </h2>
                <p className="text-[9px] text-sky-800 font-bold uppercase tracking-wider mt-0.5">
                  Stream {selectedAlloc.class} Domain Control Panel (Sports & Creative Art Only)
                </p>
              </div>
              {isDesignatedClassTeacher ? (
                <button
                  type="button"
                  onClick={handleSaveCoCurricular}
                  disabled={coCurricularLoading || !!validationError}
                  className={`font-black text-[10px] uppercase px-4 py-2 rounded-xl transition-all shadow text-white cursor-pointer ${
                    validationError ? "bg-gray-400 cursor-not-allowed" : "bg-neutral-800 hover:bg-neutral-900"
                  }`}
                >
                  {coCurricularLoading ? "LOCKING..." : "SAVE CO-CURRICULAR ASSESSMENTS ✨"}
                </button>
              ) : (
                <span className="text-[9px] text-amber-700 font-black uppercase bg-amber-50 px-3 py-2 border border-amber-300 rounded-xl max-w-xs text-right">
                  🔒 View Only Mode (Granted only to designated class stream teacher)
                </span>
              )}
            </div>

            {/* Full student list visible; horizontal scroll keeps names pinned on left */}
            <div className="overflow-x-auto border-2 border-black rounded-lg">
              <table className="w-full text-center border-collapse font-black text-xs min-w-[760px]">
                <thead className="bg-sky-100 border-b-2 border-black uppercase text-[9px] tracking-wider">
                  <tr>
                    <th className="p-2.5 text-left min-w-[220px] w-[25%] border-r border-black align-middle sticky left-0 z-20 bg-sky-100 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.3)]">
                      STUDENT LIST
                    </th>
                    {[
                      { act: "sports", type: "test", key: "sports_test", lbl: "SPORTS TEST (/5)" },
                      { act: "sports", type: "exam", key: "sports_exam", lbl: "SPORTS EXAM (/5)" },
                      { act: "art", type: "test", key: "art_test", lbl: "ART TEST (/5)" },
                      { act: "art", type: "exam", key: "art_exam", lbl: "ART EXAM (/5)" },
                    ].map((col) => (
                      <th key={col.key} className="p-2 border-r border-black min-w-[130px] w-[18.75%]">
                        <div>{col.lbl}</div>
                        <div className="flex items-center justify-center gap-1 mt-1 font-bold text-[8px] tracking-tight">
                          <button
                            type="button"
                            disabled={!isDesignatedClassTeacher}
                            onClick={() => handleCoCurricularColumnAction(col.act, col.type, col.lbl, "copy")}
                            className="bg-blue-50 border border-blue-200 text-blue-700 px-1 py-0.5 rounded hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                          >
                            COPY
                          </button>
                          <button
                            type="button"
                            disabled={!isDesignatedClassTeacher}
                            onClick={() => handleCoCurricularColumnAction(col.act, col.type, col.lbl, "cut")}
                            className="bg-amber-50 border border-amber-200 text-amber-700 px-1 py-0.5 rounded hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                          >
                            CUT
                          </button>
                          <button
                            type="button"
                            disabled={!isDesignatedClassTeacher}
                            onClick={() => {
                              if (confirm(`Wipe out all ${col.lbl} entries?`)) {
                                handleCoCurricularColumnAction(col.act, col.type, col.lbl, "clear");
                              }
                            }}
                            className="bg-rose-50 border border-rose-200 text-rose-700 px-1 py-0.5 rounded hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            CLEAR
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, idx) => {
                    const coRecord = coCurricularMarks[student.id] || {};
                    const sportsTest = coRecord[`${selectedTerm}_sports_test`] ?? "";
                    const sportsExam = coRecord[`${selectedTerm}_sports_exam`] ?? "";
                    const artTest = coRecord[`${selectedTerm}_art_test`] ?? "";
                    const artExam = coRecord[`${selectedTerm}_art_exam`] ?? "";
                    return (
                      <tr
                        key={`co_${student.id}`}
                        className="border-b border-black font-bold h-11 text-gray-900 hover:bg-sky-50/60 group"
                      >
                        <td className="p-2.5 text-left font-black uppercase text-neutral-900 border-r border-black bg-white group-hover:bg-sky-50 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(12,74,110,0.25)]">
                          {student.name}
                        </td>
                        {/* Sports Test */}
                        <td className="p-1.5 border-r border-black">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            value={sportsTest}
                            disabled={!isDesignatedClassTeacher}
                            ref={(el) => {
                              if (!coInputsRef.current[idx]) coInputsRef.current[idx] = {};
                              coInputsRef.current[idx]["sports_test"] = el;
                            }}
                            onChange={(e) => handleCoCurricularChange(student.id, "sports", "test", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, "sports_test", true)}
                            onPaste={(e) => handleCoCurricularExcelPaste(e, idx, "sports", "test")}
                            className="w-16 border-2 p-1 text-center font-black rounded-lg bg-white border-gray-300 text-gray-900 focus:border-blue-900 outline-none transition-all"
                          />
                        </td>
                        {/* Sports Exam */}
                        <td className="p-1.5 border-r border-black">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            value={sportsExam}
                            disabled={!isDesignatedClassTeacher}
                            ref={(el) => {
                              if (!coInputsRef.current[idx]) coInputsRef.current[idx] = {};
                              coInputsRef.current[idx]["sports_exam"] = el;
                            }}
                            onChange={(e) => handleCoCurricularChange(student.id, "sports", "exam", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, "sports_exam", true)}
                            onPaste={(e) => handleCoCurricularExcelPaste(e, idx, "sports", "exam")}
                            className="w-16 border-2 p-1 text-center font-black rounded-lg bg-white border-gray-300 text-gray-900 focus:border-blue-900 outline-none transition-all"
                          />
                        </td>
                        {/* Art Test */}
                        <td className="p-1.5 border-r border-black">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            value={artTest}
                            disabled={!isDesignatedClassTeacher}
                            ref={(el) => {
                              if (!coInputsRef.current[idx]) coInputsRef.current[idx] = {};
                              coInputsRef.current[idx]["art_test"] = el;
                            }}
                            onChange={(e) => handleCoCurricularChange(student.id, "art", "test", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, "art_test", true)}
                            onPaste={(e) => handleCoCurricularExcelPaste(e, idx, "art", "test")}
                            className="w-16 border-2 p-1 text-center font-black rounded-lg bg-white border-gray-300 text-gray-900 focus:border-blue-900 outline-none transition-all"
                          />
                        </td>
                        {/* Art Exam */}
                        <td className="p-1.5 border-r border-black">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            value={artExam}
                            disabled={!isDesignatedClassTeacher}
                            ref={(el) => {
                              if (!coInputsRef.current[idx]) coInputsRef.current[idx] = {};
                              coInputsRef.current[idx]["art_exam"] = el;
                            }}
                            onChange={(e) => handleCoCurricularChange(student.id, "art", "exam", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, "art_exam", true)}
                            onPaste={(e) => handleCoCurricularExcelPaste(e, idx, "art", "exam")}
                            className="w-16 border-2 p-1 text-center font-black rounded-lg bg-white border-gray-300 text-gray-900 focus:border-blue-900 outline-none transition-all"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}