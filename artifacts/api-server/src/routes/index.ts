import { Router, type IRouter } from "express";
import healthRouter from "./health";
import subjectsRouter from "./subjects";
import chaptersRouter from "./chapters";
import lecturesRouter from "./lectures";
import revisionsRouter from "./revisions";
import formulasRouter from "./formulas";
import questionsRouter from "./questions";
import dashboardRouter from "./dashboard";
import settingsRouter from "./settings";
import dailyLogRouter from "./daily_log";
import calendarTasksRouter from "./calendar_tasks";
import exportImportRouter from "./export_import";

const router: IRouter = Router();

router.use(healthRouter);
router.use(subjectsRouter);
router.use(chaptersRouter);
router.use(lecturesRouter);
router.use(revisionsRouter);
router.use(formulasRouter);
router.use(questionsRouter);
router.use(dashboardRouter);
router.use(settingsRouter);
router.use(dailyLogRouter);
router.use(calendarTasksRouter);
router.use(exportImportRouter);

export default router;
