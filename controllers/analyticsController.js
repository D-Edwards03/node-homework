const prisma = require("../db/prisma");

const getUserAnalytics = async (req, res, next) => {
  const userId = parseInt(req.params?.id, 10);

  if (isNaN(userId) || userId < 1) {
    return res.status(400).json({
      message: "The user ID passed is not valid.",
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const [taskStats, recentTasks, weeklyProgress] = await Promise.all([
      prisma.task.groupBy({
        by: ["isCompleted"],
        where: { userId },
        _count: {
          id: true,
        },
      }),
      prisma.task.findMany({
        where: { userId },
        select: {
          id: true,
          title: true,
          isCompleted: true,
          priority: true,
          createdAt: true,
          userId: true,
          User: {
            select: { name: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.task.groupBy({
        by: ["createdAt"],
        where: {
          userId,
          createdAt: { gte: oneWeekAgo },
        },
        _count: { id: true },
      }),
    ]);

    return res.status(200).json({
      taskStats,
      recentTasks,
      weeklyProgress,
    });
  } catch (err) {
    return next(err);
  }
};

const getUsersWithStats = async (req, res, next) => {
  const page = req.query.page !== undefined ? parseInt(req.query.page, 10) : 1;
  const limit = req.query.limit !== undefined ? parseInt(req.query.limit, 10) : 10;

  if (isNaN(page) || page < 1) {
    return res.status(400).json({
      message: "Page must be a positive integer greater than or equal to 1.",
    });
  }

  if (isNaN(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      message: "Limit must be an integer between 1 and 100.",
    });
  }

  const skip = (page - 1) * limit;

  try {
    const [usersRaw, totalUsers] = await Promise.all([
      prisma.user.findMany({
        include: {
          Task: {
            where: { isCompleted: false },
            select: { id: true },
            take: 5,
          },
          _count: {
            select: {
              Task: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count(),
    ]);

    const users = usersRaw.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      _count: user._count,
      Task: user.Task,
    }));

    const pages = Math.ceil(totalUsers / limit);
    const pagination = {
      page,
      limit,
      total: totalUsers,
      pages,
      hasNext: page * limit < totalUsers,
      hasPrev: page > 1,
    };

    return res.status(200).json({
      users,
      pagination,
    });
  } catch (err) {
    return next(err);
  }
};

const searchTasks = async (req, res, next) => {
  const rawQuery = typeof req.query.q === "string" ? req.query.q : "";
  const searchQuery = rawQuery.trim();

  if (!searchQuery || searchQuery.length < 2) {
    return res.status(400).json({
      error: "Search query must be at least 2 characters long",
    });
  }

  const limit = req.query.limit !== undefined ? parseInt(req.query.limit, 10) : 20;
  if (isNaN(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      error: "Limit must be an integer between 1 and 100",
    });
  }

  const searchPattern = `%${searchQuery}%`;
  const exactMatch = searchQuery;
  const startsWith = `${searchQuery}%`;

  try {
    const searchResults = await prisma.$queryRaw`
      SELECT 
        t.id,
        t.title,
        t.is_completed as "isCompleted",
        t.priority,
        t.created_at as "createdAt",
        t.user_id as "userId",
        u.name as "user_name"
      FROM tasks t
      JOIN users u ON t.user_id = u.id
      WHERE t.title ILIKE ${searchPattern} 
         OR u.name ILIKE ${searchPattern}
      ORDER BY 
        CASE 
          WHEN t.title ILIKE ${exactMatch} THEN 1
          WHEN t.title ILIKE ${startsWith} THEN 2
          WHEN t.title ILIKE ${searchPattern} THEN 3
          ELSE 4
        END,
        t.created_at DESC
      LIMIT ${limit}
    `;

    return res.status(200).json({
      results: searchResults,
      query: searchQuery,
      count: searchResults.length,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getUserAnalytics,
  getUsersWithStats,
  searchTasks,
};