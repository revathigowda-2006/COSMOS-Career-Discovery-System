
/* =====================================================
   COSMOS - CERTIFICATE GENERATION
   ===================================================== */

document.addEventListener("DOMContentLoaded", initializeCertificate);


/* =====================================================
   INITIALIZATION
   ===================================================== */

async function initializeCertificate() {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const certificateArea = document.getElementById("certificateArea");

    loading.style.display = "block";
    notEligible.style.display = "none";
    certificateArea.style.display = "none";

    try {

        // Check logged-in student

        const user = typeof getCurrentCosmosUser === "function"
            ? getCurrentCosmosUser()
            : null;

        if (!user) {
            showMessage(
                "Please log in to your COSMOS account.",
                "login.html",
                "Student Login →"
            );
            return;
        }

        // Get saved information

        const test = getSavedTest();
        const career = getSavedCareer();

        const journey = typeof getJourneyStatus === "function"
            ? getJourneyStatus() || {}
            : {};

        // Check technical test

        const score = getPercentage(test);

        if (!test || score < 60 || test.passed === false) {

            showMessage(
                "You must score at least 60% in the technical assessment to receive your certificate.",
                "test.html",
                "Take Technical Test →"
            );

            return;
        }

        // Check required stages

        const stages = [
            {
                key: "assessment",
                label: "Career Assessment",
                url: "assessment.html"
            },
            {
                key: "discover",
                label: "Discover Career",
                url: "discover.html"
            },
            {
                key: "resume",
                label: "Resume Analysis",
                url: "dashboard.html"
            },
            {
                key: "test",
                label: "Technical Test",
                url: "test.html"
            },
            {
                key: "career",
                label: "Career Recommendation",
                url: "careers.html"
            }
        ];

        const missing = stages.find(stage => {

            return !isStageDone(
                stage.key,
                journey,
                test,
                career
            );

        });

        if (missing) {

            showMessage(
                "Please complete " + missing.label +
                " before generating your certificate.",
                missing.url,
                "Complete " + missing.label + " →"
            );

            return;
        }

        // Student name

        const profile = readValue("cosmosUser") || {};

        const studentName =
            user.full_name ||
            user.fullName ||
            user.name ||
            profile.full_name ||
            profile.name ||
            "Student";

        // Department

        const department =
            user.department ||
            user.department_name ||
            profile.department ||
            profile.department_name ||
            "Not specified";

        // Career recommendation

        const recommendedCareer =
            career?.career ||
            career?.recommendedCareer ||
            career?.title ||
            career?.recommendation ||
            test?.recommendedCareer ||
            "Career Recommendation";

        // Certificate ID

        let savedCertificate = readValue("cosmos_certificate");

        let certificateId =
            savedCertificate?.certificateId ||
            createCertificateId(user);

        // Date

        const issueDate = savedCertificate?.issueDate
            ? new Date(savedCertificate.issueDate)
            : new Date();

        const validDate = Number.isNaN(issueDate.getTime())
            ? new Date()
            : issueDate;

        // Certificate details

        const certificate = {
            studentName: studentName,
            department: department,
            career: recommendedCareer,
            score: score,
            certificateId: certificateId,
            issueDate: validDate.toISOString(),
            status: "VALID"
        };

        // Display certificate

        setText("studentName", studentName);
        setText("certificateDepartment", department);
        setText("certificateCareer", recommendedCareer);
        setText("certificateScore", score + "%");
        setText("certificateNumber", certificateId);

        setText(
            "issueDate",
            validDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "long",
                year: "numeric"
            })
        );

        // Save certificate

        localStorage.setItem(
            "cosmos_certificate",
            JSON.stringify(certificate)
        );

        if (typeof saveCosmosSession === "function") {
            try {
                saveCosmosSession("cosmos_certificate", certificate);
            } catch (e) {
                console.warn(e);
            }
        }

        // Complete certificate stage

        if (typeof completeCertificateJourney === "function") {
            completeCertificateJourney();
        }

        if (typeof completeJourneyStep === "function") {
            completeJourneyStep("certificate");
        }

        // Buttons

        document.getElementById("printButton").onclick = function () {
            window.print();
        };

        document.getElementById("downloadButton").onclick =
            downloadCertificate;

        // Show certificate

        loading.style.display = "none";
        notEligible.style.display = "none";
        certificateArea.style.display = "block";

        // Save in Supabase if configured

        saveCertificateToDatabase(certificate);

    } catch (error) {

        console.error("Certificate error:", error);

        showMessage(
            "Something went wrong while generating your certificate. Please refresh the page.",
            "certificate.html",
            "Reload Certificate ↻"
        );

    }

}


/* =====================================================
   READ LOCAL STORAGE
   ===================================================== */

function readValue(key) {

    try {

        let value = localStorage.getItem(key);

        if (value !== null) {
            try {
                return JSON.parse(value);
            } catch {
                return value;
            }
        }

        value = sessionStorage.getItem(key);

        if (value !== null) {
            try {
                return JSON.parse(value);
            } catch {
                return value;
            }
        }

    } catch (error) {
        console.warn(error);
    }

    return null;
}


/* =====================================================
   GET TEST RESULT
   ===================================================== */

function getSavedTest() {

    if (typeof getCosmosSession === "function") {

        try {

            const result = getCosmosSession("cosmos_test");

            if (result) return result;

        } catch (e) {
            console.warn(e);
        }

    }

    return (
        readValue("cosmos_test") ||
        readValue("cosmos_test_result") ||
        readValue("cosmosTestResult") ||
        readValue("technicalTestResult")
    );

}


/* =====================================================
   GET CAREER RESULT
   ===================================================== */

function getSavedCareer() {

    if (typeof getCosmosSession === "function") {

        try {

            const result = getCosmosSession("cosmos_career");

            if (result) return result;

        } catch (e) {
            console.warn(e);
        }

    }

    return readValue("cosmos_career");

}


/* =====================================================
   GET TEST PERCENTAGE
   ===================================================== */

function getPercentage(test) {

    if (!test || typeof test !== "object") {
        return 0;
    }

    const percentageFields = [
        "percentage",
        "scorePercentage",
        "percent",
        "resultPercentage",
        "finalPercentage",
        "percentageScore"
    ];

    for (const field of percentageFields) {

        if (test[field] !== undefined &&
            test[field] !== null &&
            test[field] !== "") {

            const value = Number(test[field]);

            if (Number.isFinite(value)) {
                return Math.max(0, Math.min(100, value));
            }

        }

    }

    const score = Number(
        test.score ??
        test.marksObtained ??
        test.correctAnswers ??
        test.correctCount
    );

    const total = Number(
        test.totalQuestions ??
        test.total ??
        test.maxScore ??
        test.totalMarks ??
        test.questionCount
    );

    if (Number.isFinite(score) &&
        Number.isFinite(total) &&
        total > 0) {

        return Math.round((score / total) * 100);

    }

    return 0;

}


/* =====================================================
   CHECK JOURNEY COMPLETION
   ===================================================== */

function isDone(value) {

    if (value === true ||
        value === "true" ||
        value === "completed") {
        return true;
    }

    if (value && typeof value === "object") {

        return (
            value.completed === true ||
            value.completed === "true" ||
            value.status === "completed"
        );

    }

    return false;

}


function isStageDone(key, journey, test, career) {

    if (isDone(journey?.[key])) {
        return true;
    }

    const flags = {

        assessment: [
            "cosmos_assessment",
            "cosmos_assessment_completed"
        ],

        discover: [
            "cosmos_discover",
            "cosmos_discover_completed"
        ],

        resume: [
            "cosmos_resume_status",
            "cosmos
