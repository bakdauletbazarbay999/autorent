// Authorization middleware: рөлді тексеру. Мысалы: authorize('admin')
module.exports = function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Аутентификация қажет' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Құқығыңыз жеткіліксіз (403 Forbidden)' });
    }
    next();
  };
};
