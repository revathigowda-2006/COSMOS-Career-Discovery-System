
/* =========================================================
   COSMOS - CERTIFICATE GENERATION
   STEP 06
   Supabase Student Integration
   Minimum Passing Score: 60%
   ========================================================= */

document.addEventListener("DOMContentLoaded", initializeCertificate);


/* =========================================================
   MAIN INITIALIZATION
   ========================================================= */

async function initializeCertificate() {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const certificateArea = document.getElementById("certificateArea");

    if (!loading || !notEligible || !certificateArea) {
        console.error("Certificate HTML elements are missing.");
        return;
    }

    loading.style.display = "block";
    notEligible.style.display = "none";
    certificateArea.style.display = "none";

    try {

        // CHECK LOGIN

        if (typeof requireCosmosStudent === "function") {

            const allowed = requireCosmosStudent();

            if (allowed === false) {
                loading.style.display = "none";
                return;
            }
        }

        const user = typeof getCurrentCosmosUser === "function"
            ? getCurrentCosmosUser()
            : null;

        if (!user || !user.username) {
            throw new Error("Please log in to your student account.");
        }


        // CONNECT TO SUPABASE

        if (typeof waitForSupabase !== "function") {
            throw new Error("Supabase configuration is missing.");
        }

        const supabase = await waitForSupabase();

        if (!supabase) {
            throw new Error("Unable to connect to Supabase.");
        }


        // FETCH REGISTERED STUDENT

        const student = await fetchRegisteredStudent(
            supabase,
            user.username
        );


        // FETCH TEST RESULT

        const test = getSavedTestResult();

        if (!test) {

            showCertificateMessage(
                "Please complete your department test before generating your certificate.",
                "test.html",
                "Take Department Test →"
            );

            return;
        }


        // CHECK TEST SCORE

        const score = getTestPercentage(test);

        if (score < 60 || test.passed === false) {

            showCertificateMessage(
                `Your score is ${score}%. You need at least 60% to receive your certificate.`,
                "test.html",
                "Retake Test →"
            );

            return;
        }


        // CAREER RESULT

        const careerResult = getSavedCareerResult();

        const career =
            careerResult?.career ||
            careerResult?.recommendedCareer ||
            careerResult?.title ||
            careerResult?.recommendation ||
            test?.recommendedCareer ||
            "Career Recommendation";


        // STUDENT DETAILS

        const studentName =
            student.full_name ||
            student.username ||
            "Student";

        const department =
            student.department ||
            "Not specified";


        // CHECK EXISTING CERTIFICATE

        const existingCertificate =
            await getExistingCertificateFromDatabase(
                supabase,
                student.id
            );

        const localCertificate = getSavedCertificate();


        // GENERATE OR REUSE CERTIFICATE ID

        const certificateId =
            existingCertificate?.certificate_id ||
            localCertificate?.certificateId ||
            createCertificateId(student);


        // ISSUE DATE

        const savedDate =
            existingCertificate?.issue_date ||
            localCertificate?.issueDate;

        const issueDate = savedDate
            ? new Date(savedDate)
            : new Date();

        const validDate = Number.isNaN(issueDate.getTime())
            ? new Date()
            : issueDate;


        // CERTIFICATE OBJECT

        const certificateData = {

            certificateId: certificateId,

            certificateNumber: certificateId,

            studentName: studentName,

            department: department,

            career: career,

            score: score,

            issueDate: validDate.toISOString(),

            status: "VALID"
        };


        // DISPLAY CERTIFICATE DETAILS

        setText("studentName", studentName);

        setText("certificateScore", `${score}%`);

        setText("certificateNumber", certificateId);

        setText("certificateDepartment", department);

        setText("certificateCareer", career);

        setText(
            "issueDate",
            validDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "long",
                year: "numeric"
            })
        );


        // SAVE LOCALLY

        localStorage.setItem(
            "cosmos_certificate",
            JSON.stringify(certificateData)
        );

        localStorage.setItem(
            "cosmos_certificate_completed",
            "completed"
        );


        // UPDATE JOURNEY

        try {

            if (typeof completeCertificateJourney === "function") {
                completeCertificateJourney();
            }

            if (typeof completeJourneyStep === "function") {
                completeJourneyStep("certificate");
            }

        } catch (error) {

            console.warn("Journey update failed:", error);
        }


        // PRINT BUTTON

        const printButton = document.getElementById("printButton");

        if (printButton) {
            printButton.onclick = () => window.print();
        }


        // DOWNLOAD BUTTON

        const downloadButton = document.getElementById("downloadButton");

        if (downloadButton) {
            downloadButton.onclick = downloadCertificate;
        }


        // SHOW CERTIFICATE

        loading.style.display = "none";
        notEligible.style.display = "none";
        certificateArea.style.display = "block";


        // SAVE TO SUPABASE

        try {

            await saveCertificateToDatabase(
                supabase,
                certificateData,
                student
            );

        } catch (error) {

            console.error(
                "Certificate database saving failed:",
                error
            );
        }


        console.log("COSMOS Certificate Generated Successfully.");
        console.log("Student:", studentName);
        console.log("Department:", department);
        console.log("Score:", score);
        console.log("Certificate ID:", certificateId);
        console.log("Issue Date:", validDate);

    } catch (error) {

        console.error("COSMOS Certificate Error:", error);

        showCertificateMessage(
            error.message ||
            "Unable to generate certificate. Please try again.",
            "certificate.html",
            "Try Again ↻"
        );
    }
}


/* =========================================================
   FETCH REGISTERED STUDENT
   ========================================================= */

async function fetchRegisteredStudent(supabase, username) {

    const { data, error } = await supabase
        .from("students")
        .select("id, full_name, username, department")
        .eq("username", username.trim())
        .maybeSingle();

    if (error) {
        console.error("Student fetching error:", error);
        throw new Error("Unable to fetch registered student details. Check Supabase permissions.");
    }

    if (!data) {
        throw new Error("Student was not found in the registered students table.");
    }

    console.log("Registered student:", data);

    return data;
}


/* =========================================================
   FETCH EXISTING CERTIFICATE
   ========================================================= */

async function getExistingCertificateFromDatabase(
    supabase,
    studentId
) {

    const { data, error } = await supabase
        .from("certificates")
        .select("certificate_id, issue_date")
        .eq("user_id", studentId)
        .order("issue_date", { ascending: false })
        .limit(1);

    if (error) {
        console.warn("Certificate lookup failed:", error.message);
        return null;
    }

    return data?.[0] || null;
}


/* =========================================================
   GET SAVED TEST RESULT
   ========================================================= */

function getSavedTestResult() {

    if (typeof getCosmosSession === "function") {

        try {

            const result = getCosmosSession("cosmos_test");

            if (result && typeof result === "object") {
                return result;
            }

        } catch (error) {
            console.warn(error);
        }
    }

    const keys = [
        "cosmos_test",
        "cosmos_test_result",
        "cosmosTestResult",
        "technicalTestResult"
    ];

    for (const key of keys) {

        const result = readStoredValue(key);

        if (result && typeof result === "object") {
            return result;
        }
    }

    return null;
}


/* =========================================================
   CALCULATE TEST PERCENTAGE
   ========================================================= */

function getTestPercentage(test) {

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
                return Math.max(0, Math.min(100, Math.round(value)));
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

    if (
        Number.isFinite(score) &&
        Number.isFinite(total) &&
        total > 0
    ) {
        return Math.max(
            0,
            Math.min(100, Math.round((score / total) * 100))
        );
    }


    if (Number.isFinite(score) && score >= 0 && score <= 100) {
        return score;
    }

    return 0;
}


/* =========================================================
   GET CAREER RESULT
   ========================================================= */

function getSavedCareerResult() {

    if (typeof getCosmosSession === "function") {

        try {

            const result = getCosmosSession("cosmos_career");

            if (result && typeof result === "object") {
                return result;
            }

        } catch (error) {
            console.warn(error);
        }
    }

    const result = readStoredValue("cosmos_career");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =========================================================
   GET SAVED CERTIFICATE
   ========================================================= */

function getSavedCertificate() {

    const result = readStoredValue("cosmos_certificate");

    return result && typeof result === "object"
        ? result
        : null;
}


/* =========================================================
   READ STORAGE
   ========================================================= */

function readStoredValue(key) {

    for (const storage of [localStorage, sessionStorage]) {

        try {

            const raw = storage.getItem(key);

            if (raw === null) {
                continue;
            }

            try {
                return JSON.parse(raw);
            } catch {
                return raw;
            }

        } catch (error) {
            console.warn("Storage error:", error);
        }
    }

    return null;
}


/* =========================================================
   CREATE CERTIFICATE ID
   ========================================================= */

function createCertificateId(student) {

    const studentId = student?.id || student?.username || "STUDENT";

    const namePart = String(studentId)
        .replace(/[^A-Za-z0-9]/g, "")
        .substring(0, 6)
        .toUpperCase() || "STUD";

    const randomPart = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    return `COSMOS-${namePart}-${randomPart}`;
}


/* =========================================================
   DISPLAY TEXT
   ========================================================= */

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = String(value ?? "");
    } else {
        console.warn(`HTML element #${id} not found.`);
    }
}


/* =========================================================
   SHOW ERROR MESSAGE
   ========================================================= */

function showCertificateMessage(messageText, url, buttonText) {

    const loading = document.getElementById("certificateLoading");
    const notEligible = document.getElementById("notEligible");
    const message = document.getElementById("notEligibleMessage");
    const certificateArea = document.getElementById("certificateArea");

    if (loading) {
        loading.style.display = "none";
    }

    if (certificateArea) {
        certificateArea.style.display = "none";
    }

    if (notEligible) {
        notEligible.style.display = "block";
    }

    if (message) {
        message.textContent = messageText;
    }

    const link = notEligible?.querySelector("a");

    if (link) {

        link.href = url;
        link.textContent = buttonText;

        if (url === "certificate.html") {

            link.onclick = function(event) {
                event.preventDefault();
                window.location.reload();
            };
        }
    }

    console.info("Certificate:", messageText);
}


/* =========================================================
   SAVE CERTIFICATE TO SUPABASE
   ========================================================= */

async function saveCertificateToDatabase(
    supabase,
    certificate,
    student
) {

    if (!student?.id) {
        throw new Error("Student database ID is missing.");
    }

    const { error } = await supabase
        .from("certificates")
        .upsert(
            {
                certificate_id: certificate.certificateId,
                user_id: student.id,
                student_name: certificate.studentName,
                department: certificate.department,
                career: certificate.career,
                score: certificate.score,
                issue_date: certificate.issueDate,
                status: certificate.status
            },
            {
                onConflict: "certificate_id"
            }
        );

    if (error) {
        throw error;
    }

    console.log("Certificate saved in Supabase.");
}


/* =========================================================
   DOWNLOAD CERTIFICATE PDF
   ========================================================= */

async function downloadCertificate() {

    const certificateCard =
        document.querySelector(".certificate-card");

    const downloadButton =
        document.getElementById("downloadButton");

    if (!certificateCard) {
        alert("Certificate not found.");
        return;
    }

    if (typeof html2pdf !== "function") {
        alert("PDF library did not load. Please refresh the page.");
        return;
    }

    const studentName =
        document.getElementById("studentName")?.textContent.trim()
        || "Student";

    const certificateId =
        document.getElementById("certificateNumber")?.textContent.trim()
        || "Certificate";

    const filename =
        `COSMOS-Certificate-${studentName}-${certificateId}`
        .replace(/[^A-Za-z0-9_-]+/g, "-") + ".pdf";

    const originalText =
        downloadButton?.textContent || "Download PDF";

    if (downloadButton) {
        downloadButton.disabled = true;
        downloadButton.textContent = "Preparing PDF...";
    }

    try {

        const options = {

            margin: 6,

            filename: filename,

            image: {
                type: "jpeg",
                quality: 0.98
            },

            html2canvas: {
                scale: 2,
                useCORS: true,
                backgroundColor: "#ffffff"
            },

            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "landscape"
            }
        };

        await html2pdf()
            .set(options)
            .from(certificateCard)
            .save();

    } catch (error) {

        console.error("PDF download error:", error);

        alert("Unable to download certificate. Please try again.");

    } finally {

        if (downloadButton) {
            downloadButton.disabled = false;
            downloadButton.textContent = originalText;
        }
    }
}
