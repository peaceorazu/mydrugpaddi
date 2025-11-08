import React, { useState, useEffect, useRef } from "react";
import DarkModeToggle from "./components/dark";
import Tesseract from "tesseract.js";
// import { db } from "./firebase";
// import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "./firebase";
// import OpenAI from "openai";

interface Reminder {
  id: number;
  time: string;
  medicine: string;
  dosage: string;
  tone: string;
  days: string[];
  isEditing?: boolean;
}

const tones = [
  { label: "Chime", file: "/Alarm-chosic.com_.mp3" },
  { label: "Beep", file: "/Alarm-Clock-Short-chosic.com_.mp3" },
  { label: "Alert", file: "/alexander-nakarada-silly-intro(chosic.com).mp3" },
  { label: "Bell", file: "/Burglar-Alarm-chosic.com_.mp3" },
  { label: "Digital", file: "/mixkit-classic-alarm-995.wav" },
];

const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface Props {
  onLogout: () => void;
}

const Dashboard: React.FC<Props> = ({ onLogout }) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [newTime, setNewTime] = useState<string>("");
  const [newMedicine, setNewMedicine] = useState<string>("");
  const [newDosage, setNewDosage] = useState<string>("");
  const [newTone, setNewTone] = useState<string>(tones[0].file);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ocrText, setOcrText] = useState<string>("");
  const [eli5Text, setEli5Text] = useState<string>("");
  // const [history, setHistory] = useState<any[]>([]);
  const [user] = useAuthState(auth);

  

  // Upload handler
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) setSelectedImage(URL.createObjectURL(file));
  };

  

  // Toggle day selection
  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  // Add new reminder
  const addReminder = () => {
    if (newTime && newMedicine && newDosage && selectedDays.length > 0) {
      setReminders([
        ...reminders,
        {
          id: Date.now(),
          time: newTime,
          medicine: newMedicine,
          dosage: newDosage,
          tone: newTone,
          days: selectedDays,
        },
      ]);
      setNewTime("");
      setNewMedicine("");
      setNewDosage("");
      setNewTone(tones[0].file);
      setSelectedDays([]);
    } else {
      alert("Please fill all fields and select at least one day.");
    }
  };

  const deleteReminder = (id: number) => {
    setReminders(reminders.filter((rem) => rem.id !== id));
  };

  const toggleEdit = (id: number) => {
    setReminders(
      reminders.map((rem) =>
        rem.id === id ? { ...rem, isEditing: !rem.isEditing } : rem
      )
    );
  };

  const updateReminder = (
    id: number,
    newTime: string,
    newMedicine: string,
    newDosage: string,
    newTone: string,
    newDays: string[]
  ) => {
    setReminders(
      reminders.map((rem) =>
        rem.id === id
          ? {
              ...rem,
              time: newTime,
              medicine: newMedicine,
              dosage: newDosage,
              tone: newTone,
              days: newDays,
              isEditing: false,
            }
          : rem
      )
    );
  };

  // Alarm trigger
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5); // HH:MM
      const today = now.toLocaleString("en-US", { weekday: "short" });

      reminders.forEach((reminder) => {
        if (reminder.time === currentTime && reminder.days.includes(today)) {
          alert(
            `⏰ Time to take your medication!\n${reminder.medicine} - ${reminder.dosage}`
          );
          if (audioRef.current) {
            audioRef.current.src = reminder.tone;
            audioRef.current.play().catch(() => console.log("Playback blocked"));
          }
        }
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [reminders]);

  const previewTone = () => {
    if (audioRef.current) {
      audioRef.current.src = newTone;
      audioRef.current.play().catch(() => console.log("Preview blocked"));
    }
  };

  const handleOCR = async () => {
  if (!selectedImage) return;
  setOcrText("Extracting text... please wait.");

  try {
    const result = await Tesseract.recognize(selectedImage, "eng", {
      logger: (m) => console.log(m),
    });

    const extracted = result.data.text.trim();
    setOcrText(extracted || "No text found. Please try another image.");
  } catch (error) {
    console.error("OCR error:", error);
    setOcrText("Error reading image. Please try again.");
  }
};

  const handleExplain = async () => {
  if (!ocrText) return;
  setEli5Text("Thinking...");

  try {
    const response = await fetch("http://localhost:5000/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: ocrText }),
    });

    const data = await response.json();

    if (data.explanation) {
      setEli5Text(data.explanation);
    } else {
      setEli5Text("Couldn't get explanation. Try again later.");
    }
  } catch (error) {
    console.error("AI fetch error:", error);
    setEli5Text("Server connection failed. Please try again later.");
  }
};

  const [simplifiedText, setSimplifiedText] = useState("");
  const speakText = (text: string) => {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US"; 
    speech.rate = 1; 
    speech.pitch = 1; 

window.speechSynthesis.speak(speech);
};


  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-900 relative">
      {/* 🌙 Reusable Dark Mode Toggle */}
      <DarkModeToggle />

      {/* Navbar */}
      <nav className="bg-purple-600 dark:bg-gray-800 text-white p-4 shadow-md flex justify-between items-center">
        <h1 className="text-2xl font-bold">💊 MyDrugPaddi</h1>
        <button
          onClick={onLogout}
          className="bg-green-500 text-white px-3 py-1 rounded-lg hover:bg-green-600 transition"
        >
          Logout
        </button>
      </nav>

      <main className="flex-1 p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upload Section */}
        <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg flex flex-col items-center">
          <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">
            Upload Prescription
          </h2>

          <label className="cursor-pointer bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition">
            Select File
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          {selectedImage && (
            <div className="mt-4 w-full">
              <p className="text-gray-600 dark:text-gray-300 mb-2">Preview:</p>
              <img
                src={selectedImage}
                alt="Prescription Preview"
                className="w-full rounded-lg shadow-md mb-4"
              />

              {/* OCR + Explanation */}
              <button
                onClick={handleOCR}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition w-full"
              >
                🧠 Extract Text
              </button>

              {ocrText && (
                <div className="mt-4 bg-gray-100 dark:bg-gray-700 p-3 rounded-lg text-sm text-gray-900 dark:text-gray-100">
                  <h3 className="font-semibold mb-2">Extracted Text:</h3>
                  <p>{ocrText}</p>

                  <button
                    onClick={handleExplain}
                    className="mt-3 bg-purple-600 text-white px-3 py-2 rounded-lg hover:bg-purple-700 transition"
                  >
                    🩺 Simplify
                  </button>
                </div>
              )}

          
            </div>
          )}
        </section>


        {/* Reminders */}
        <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg">
          <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-100">
            Medication Reminders
          </h2>

          {/* Inputs */}
          <div className="space-y-2 mb-4">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            <input
              type="text"
              placeholder="Medicine Name"
              value={newMedicine}
              onChange={(e) => setNewMedicine(e.target.value)}
              className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            <input
              type="text"
              placeholder="Dosage (e.g. 2 pieces)"
              value={newDosage}
              onChange={(e) => setNewDosage(e.target.value)}
              className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />

            {/* Days selection */}
            <div className="flex flex-wrap gap-2">
              {daysOfWeek.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`px-2 py-1 rounded-lg border ${
                    selectedDays.includes(day)
                      ? "bg-green-600 text-white border-green-600"
                      : "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            {/* Tone selector + preview */}
            <div className="flex gap-2">
              <select
                value={newTone}
                onChange={(e) => setNewTone(e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 flex-1 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                {tones.map((tone, idx) => (
                  <option key={idx} value={tone.file}>
                    {tone.label}
                  </option>
                ))}
              </select>
              <button
                onClick={previewTone}
                className="bg-green-500 text-white px-3 py-2 rounded-lg hover:bg-green-600 transition"
              >
                Preview
              </button>
            </div>

            <button
              onClick={addReminder}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition w-full"
            >
              Add Reminder
            </button>
          </div>

          {/* Reminder List */}
          {reminders.length === 0 ? (
            <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-lg text-center text-gray-500 dark:text-gray-300">
              ⏰ No reminders set yet
            </div>
          ) : (
            <ul className="space-y-2">
              {reminders.map((rem) => (
                <li
                  key={rem.id}
                  className="p-3 bg-blue-50 dark:bg-gray-700 border border-blue-200 dark:border-gray-600 rounded-lg flex flex-col gap-2"
                >
                  {rem.isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="time"
                        value={rem.time}
                        onChange={(e) =>
                          updateReminder(
                            rem.id,
                            e.target.value,
                            rem.medicine,
                            rem.dosage,
                            rem.tone,
                            rem.days
                          )
                        }
                        className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                      />
                      <input
                        type="text"
                        value={rem.medicine}
                        onChange={(e) =>
                          updateReminder(
                            rem.id,
                            rem.time,
                            e.target.value,
                            rem.dosage,
                            rem.tone,
                            rem.days
                          )
                        }
                        className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                      />
                      <input
                        type="text"
                        value={rem.dosage}
                        onChange={(e) =>
                          updateReminder(
                            rem.id,
                            rem.time,
                            rem.medicine,
                            e.target.value,
                            rem.tone,
                            rem.days
                          )
                        }
                        className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                      />
                      <select
                        value={rem.tone}
                        onChange={(e) =>
                          updateReminder(
                            rem.id,
                            rem.time,
                            rem.medicine,
                            rem.dosage,
                            e.target.value,
                            rem.days
                          )
                        }
                        className="border border-gray-300 dark:border-gray-600 rounded-lg p-2 w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                      >
                        {tones.map((tone, idx) => (
                          <option key={idx} value={tone.file}>
                            {tone.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-2">
                        {daysOfWeek.map((day) => (
                          <button
                            key={day}
                            onClick={() =>
                              updateReminder(
                                rem.id,
                                rem.time,
                                rem.medicine,
                                rem.dosage,
                                rem.tone,
                                rem.days.includes(day)
                                  ? rem.days.filter((d) => d !== day)
                                  : [...rem.days, day]
                              )
                            }
                            className={`px-2 py-1 rounded-lg border ${
                              rem.days.includes(day)
                                ? "bg-green-600 text-white border-green-600"
                                : "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600"
                            }`}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium">
                        {rem.time} - {rem.medicine} ({rem.dosage})
                      </p>
                      <p>Days: {rem.days.join(", ")}</p>
                      <p>
                        Tone: {tones.find((t) => t.file === rem.tone)?.label}
                      </p>
                    </div>
                  )}
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => toggleEdit(rem.id)}
                      className="px-3 py-1 rounded-lg bg-yellow-500 text-white hover:bg-yellow-600 transition"
                    >
                      {rem.isEditing ? "Save" : "Edit"}
                    </button>
                    <button
                      onClick={() => deleteReminder(rem.id)}
                      className="px-3 py-1 rounded-lg bg-red-600 text-white hover:bg-red-700 transition"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {eli5Text && (
            <button onClick={() => speakText(eli5Text)} className="btn btn-primary mt-3">
              🔊 Play Explanation
            </button>
          )}
        </section>
      </main>

      <audio ref={audioRef} />

      <footer className="bg-gray-100 dark:bg-gray-800 text-center p-4 text-sm text-gray-600 dark:text-gray-300">
        © {new Date().getFullYear()} MyDrugPaddi. All rights reserved.
      </footer>
    </div>
  );
};

export default Dashboard;
