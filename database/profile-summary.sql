SELECT DB_NAME() AS DatabaseName,
       (SELECT COUNT_BIG(*) FROM dbo.LearnerProfile) AS Profiles,
       (SELECT COUNT_BIG(*) FROM dbo.LearnerLanguage) AS Languages,
       (SELECT COUNT_BIG(*) FROM dbo.LearnerEnrolment) AS Enrolments;
