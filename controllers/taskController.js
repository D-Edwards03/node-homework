const { taskSchema, patchTaskSchema } = require("../validation/taskSchema");
const prisma = require("../db/prisma");

const taskCounter = (() => {
  let lastTaskNumber = 0;
  return () => {
    lastTaskNumber += 1;
    return lastTaskNumber;
  };
})();

const formatTask = (task) => ({
  id: task.id,
  title: task.title,
  isCompleted: task.is_completed,
});

const create = async (req, res, next) => {
  // Ensure req.body is an object before validating
  if (!req.body) req.body = {};

  // Validate req.body with taskSchema
  const { error, value } = taskSchema.validate(req.body);

  // Return 400 if validation fails
  if (error) {
    return res.status(400).json({
      message: error.details[0].message,
    });
  }

  try {
    const task = await prisma.task.create({
      data: {
        title: value.title,
        is_completed: value.isCompleted,
        user_id: global.user_id,
      },
      select: {
        id: true,
        title: true,
        is_completed: true,
      },
    });

    return res.status(201).json(formatTask(task));
  } catch (err) {
    return next(err);
  }
};

const index = async (req, res) => {
  const tasks = await prisma.task.findMany({
    where: {
      user_id: global.user_id, // only the tasks for this user!
    },
    select: { title: true, is_completed: true, id: true },
  });

  // Return 404 if the user has no tasks
  if (tasks.length === 0) {
    return res.status(404).json({ message: "No tasks found for this user." });
  }

  // Return 200 and an array of tasks
  res.status(200).json(tasks.map(formatTask));
};

const show = async (req, res, next) => {
  const id = parseInt(req.params?.id);

  if (!id) {
    return res.status(400).json({
      message: "The task ID passed is not valid.",
    });
  }

  try {
    const task = await prisma.task.findUnique({
      where: {
        id,
        user_id: global.user_id,
      },
      select: {
        id: true,
        title: true,
        is_completed: true,
      },
    });

    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    return res.status(200).json(formatTask(task));
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  if (!req.body) req.body = {};

  // Validate req.body with patchTaskSchema first
  const { error, value: taskChange } = patchTaskSchema.validate(req.body);

  // Return 400 if validation fails
  if (error) {
    return res.status(400).json({
      message: error.details[0].message,
    });
  }

  const id = parseInt(req.params?.id);
  if (!id) {
    return res.status(400).json({
      message: "The task ID passed is not valid.",
    });
  }

  if (Object.keys(taskChange).length === 0) {
    return res.status(400).json({
      message: "No valid fields provided for update.",
    });
  }

  // Map camelCase isCompleted from Joi to snake_case is_completed in schema.prisma
  const data = {};
  if (taskChange.title !== undefined) data.title = taskChange.title;
  if (taskChange.isCompleted !== undefined) data.is_completed = taskChange.isCompleted;

  try {
    const task = await prisma.task.update({
      data,
      where: {
        id,
        user_id: global.user_id,
      },
      select: { title: true, is_completed: true, id: true },
    });

    return res.status(200).json(formatTask(task));
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "The task was not found." });
    } else {
      return next(err); // pass other errors to the global error handler
    }
  }
};

const deleteTask = async (req, res, next) => {
  const id = parseInt(req.params?.id);

  if (!id) {
    return res.status(400).json({
      message: "The task ID passed is not valid.",
    });
  }

  try {
    const deletedTask = await prisma.task.delete({
      where: {
        id,
        user_id: global.user_id,
      },
      select: {
        id: true,
        title: true,
        is_completed: true,
      },
    });

    return res.status(200).json(formatTask(deletedTask));
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Task not found." });
    } else {
      return next(err);
    }
  }
};

module.exports = {
    create,
    index,
    show,
    update,
    deleteTask
}