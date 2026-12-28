// BR-03: a trip can only move one step forward.
const NEXT = { ASSIGNED: 'DRIVER_ARRIVED', DRIVER_ARRIVED: 'IN_PROGRESS', IN_PROGRESS: 'COMPLETED' };
const canMove = (from, to) => NEXT[from] !== undefined && NEXT[from] === to;
module.exports = { NEXT, canMove };
