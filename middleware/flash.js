function flashMiddleware(req, res, next) {
  if (!req.session) {
    req.flash = () => {};
    res.locals.flash = { success: [], error: [], info: [] };
    return next();
  }

  req.flash = (type, message) => {
    if (!req.session.flash) {
      req.session.flash = { success: [], error: [], info: [] };
    }
    const bucket = ['success', 'error', 'info'].includes(type) ? type : 'info';
    if (message) {
      req.session.flash[bucket].push(String(message));
    }
  };

  const currentFlash = req.session.flash || { success: [], error: [], info: [] };
  res.locals.flash = {
    success: Array.isArray(currentFlash.success) ? currentFlash.success : [],
    error: Array.isArray(currentFlash.error) ? currentFlash.error : [],
    info: Array.isArray(currentFlash.info) ? currentFlash.info : []
  };

  // Clear flash messages after reading them for this response
  req.session.flash = { success: [], error: [], info: [] };

  return next();
}

module.exports = flashMiddleware;
