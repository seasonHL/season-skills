// Each joint lives in its parent's coordinates. Its boxes stay in local space.
export function puppet(stage, parts, parent = stage.S) {
  const root = stage.group(parent),
    joints = Object.create(null),
    rest = [];
  for (const part of parts) {
    const {
      key,
      at = [0, 0, 0],
      parent: owner,
      boxes = [],
      rotation = [0, 0, 0],
    } = part;
    if (!key || joints[key] || (owner && !joints[owner]))
      throw Error("关节重名或父节点未建立 " + key);
    const joint = stage.group(owner ? joints[owner] : root, ...at);
    joints[key] = joint;
    joint.rotation.set(...rotation);
    for (const p of boxes) stage.box(joint, ...p);
    rest.push([joint, at, rotation]);
  }
  function reset() {
    for (const [joint, pos, rot] of rest) {
      joint.position.set(...pos);
      joint.rotation.set(...rot);
      joint.scale.setScalar(1);
      joint.visible = true;
    }
  }
  return { root, joints, reset };
}
