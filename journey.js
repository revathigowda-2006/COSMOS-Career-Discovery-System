
/* =========================================================
   COSMOS JOURNEY
   CONSISTENT COMPLETION STATUS
   ========================================================= */


/* =====================================================
   CAREER ASSESSMENT
   ===================================================== */

function completeAssessmentJourney() {
    localStorage.setItem("cosmos_assessment_completed", "completed");
    localStorage.setItem("cosmos_assessment", "completed");
}


/* =====================================================
   DISCOVER
   ===================================================== */

function completeDiscoverJourney() {
    localStorage.setItem("cosmos_discover_completed", "completed");
    localStorage.setItem("cosmos_discover", "completed");
}


/* =====================================================
   RESUME BUILDER
   ===================================================== */

function completeResumeJourney() {
    localStorage.setItem("cosmos_resume_completed", "completed");
    localStorage.setItem("cosmos_resume_status", "completed");
}


/* =====================================================
   TECHNICAL TEST
   ===================================================== */

function completeTestJourney() {
    localStorage.setItem("cosmos_test_completed", "completed");
    localStorage.setItem("cosmos_test_status", "completed");
}


/* =====================================================
   CAREER RECOMMENDATION
   ===================================================== */

function completeCareerJourney() {
    localStorage.setItem("cosmos_career_completed", "completed");
}


/* =====================================================
   CERTIFICATE
   ===================================================== */

function completeCertificateJourney() {
    localStorage.setItem("cosmos_certificate_completed", "completed");
}


/* =====================================================
   READ STORED VALUE
   ===================================================== */

function getJourneyStoredValue(key) {
    try {
        const value = localStorage.getItem(key);

        if (value === null) {
            return null;
        }

        try {
            return JSON.parse(value);
        } catch {
            return value;
        }

    } catch (error) {
        console.error("COSMOS storage read error:", key, error);
        return null;
    }
}


/* =====================================================
   CHECK COMPLETION VALUE
   ===================================================== */

function isJourneyCompleted(value) {
    return (
        value === true ||
        value === "true" ||
        value === "completed" ||
        (
            value !== null &&
            typeof value === "object" &&
            (
                value.completed === true ||
                value.completed === "true" ||
                value.completed === "completed" ||
                value.status === "completed"
            )
        )
    );
}


/* =====================================================
   GET JOURNEY COMPLETION STATUS
   ===================================================== */

function getJourneyStatus() {

    const testResult = getJourneyStoredValue("cosmos_test");

    const resumeResult = getJourneyStoredValue("cosmos_resume");

    /* ASSESSMENT */

    const assessmentCompleted =
        isJourneyCompleted(getJourneyStoredValue("cosmos_assessment")) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_assessment_completed"));

    /* DISCOVER */

    const discoverCompleted =
        isJourneyCompleted(getJourneyStoredValue("cosmos_discover")) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_discover_completed"));

    /* RESUME BUILDER */

    let resumeCompleted =
        isJourneyCompleted(getJourneyStoredValue("cosmos_resume_status")) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_resume_completed"));

    if (
        !resumeCompleted &&
        resumeResult &&
        typeof resumeResult === "object"
    ) {
        resumeCompleted = Boolean(
            resumeResult.name ||
            resumeResult.resumeName
        );
    }

    if (
        !resumeCompleted &&
        typeof getCosmosSession === "function"
    ) {
        try {
            const savedResume = getCosmosSession("cosmos_resume");

            resumeCompleted = Boolean(
                savedResume &&
                typeof savedResume === "object" &&
                (
                    savedResume.name ||
                    savedResume.resumeName
                )
            );

        } catch (error) {
            console.warn("COSMOS resume session read error:", error);
        }
    }

    /* TECHNICAL TEST */

    let testCompleted =
        isJourneyCompleted(getJourneyStoredValue("cosmos_test_completed")) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_test_status"));

    if (
        !testCompleted &&
        testResult &&
        typeof testResult === "object"
    ) {
        testCompleted = (
            testResult.score !== undefined ||
            testResult.percentage !== undefined ||
            testResult.scorePercentage !== undefined ||
            testResult.completed === true
        );
    }

    /* CAREER RECOMMENDATION */

    const careerResult = getJourneyStoredValue("cosmos_career");

    const careerCompleted =
        isJourneyCompleted(careerResult) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_career_completed")) ||
        (
            careerResult !== null &&
            typeof careerResult === "object" &&
            Boolean(
                careerResult.career ||
                careerResult.recommendedCareer ||
                careerResult.title ||
                careerResult.recommendation
            )
        );

    /* CERTIFICATE */

    const certificateCompleted =
        isJourneyCompleted(getJourneyStoredValue("cosmos_certificate")) ||
        isJourneyCompleted(getJourneyStoredValue("cosmos_certificate_completed"));

    /* RETURN STATUS */

    return {
        assessment: assessmentCompleted,
        discover: discoverCompleted,
        resume: resumeCompleted,
        test: testCompleted,
        career: careerCompleted,
        certificate: certificateCompleted
    };
}
