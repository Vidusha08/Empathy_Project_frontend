/// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegistrationPage from "./pages/RegistrationPage";
import DashboardPage from "./pages/DashboardPage";
import ChatPage from "./pages/ChatPage";
import GeneralEmpathyChatPage from "./pages/GeneralEmpathyChatPage";
import ContentPage from "./pages/ContentPage";
import StudyGuidePage from "./pages/StudyGuidePage";
import ActivityPreviewPage from "./pages/ActivityPreviewPage";
import AssessmentPage from "./pages/AssessmentPage";
import QuizPage from "./pages/QuizPage";
import ChatHistoryPage from "./pages/ChatHistoryPage";
import SupportPage from "./pages/SupportPage";
import SettingsPage from "./pages/SettingsPage";
import Layout from "./components/common/Layout";
import PrivateRoute from "./components/common/PrivateRoute";
 
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />
 
        <Route element={<PrivateRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/general-empathy-chat" element={<Navigate to="/chat" replace />} />
            <Route path="/content" element={<ContentPage />} />
            <Route path="/study-guide" element={<StudyGuidePage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/history" element={<ChatHistoryPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="/assessment" element={<AssessmentPage />} />
          <Route path="/activity-preview" element={<ActivityPreviewPage />} />
        </Route>
 
        {/* Unknown URLs go to the landing page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

/*import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import RegistrationPage from "./pages/RegistrationPage";
import DashboardPage from "./pages/DashboardPage";
import ChatPage from "./pages/ChatPage";
import ContentPage from "./pages/ContentPage";
import StudyGuidePage from "./pages/StudyGuidePage";
import ActivityPreviewPage from "./pages/ActivityPreviewPage";
import AssessmentPage from "./pages/AssessmentPage";
import QuizPage from "./pages/QuizPage";
import ChatHistoryPage from "./pages/ChatHistoryPage";
import Layout from "./components/common/Layout";
import PrivateRoute from "./components/common/PrivateRoute";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />

        <Route element={<PrivateRoute />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/content" element={<ContentPage />} />
            <Route path="/study-guide" element={<StudyGuidePage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/history" element={<ChatHistoryPage />} />
          </Route>
        </Route>

        <Route path="/assessment" element={<AssessmentPage />} />

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}*/
