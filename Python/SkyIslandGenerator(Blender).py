# Stylized sky island for Blender.
# Scripting tab > New > paste this in > Run Script (Alt+P).
# Pivot is (0,0,0): the rim sits at Z = 0, grass is just above it, rock hangs below.
import math
import random

# ---------- change these ----------
islandSeed = 7            # any whole number; each one makes a different island
smoothShading = True      # one lighting style for the whole island:
                          # True = soft and rounded, False = chunky facets

cavernCount = 3           # caverns to dig (0 = solid island)
cavernSize = 420          # average cavern radius, cm
tunnelWidth = 320         # tunnel and ramp width, cm (height is about the same)
rampAngle = 30            # steepest ramp in degrees (Unreal characters can walk ~44)
caveMouths = 2            # openings in the cliff sides
voronoiSize = 200         # size of the Voronoi rock plates on cave walls, cm
voronoiDepth = 60         # how deep the cracks between plates go, cm (0 = plain walls)

# ---------- shape settings (sizes in cm, converted to meters for Blender) ----------
SETTINGS = dict(
    seed=islandSeed,
    radius=2000,      # average island radius
    depth=2600,       # approximate length of the hanging rock
    top_height=140,   # tallest possible bump on top (0 = perfectly flat)
    coast=0.3,        # outline wobble: 0 = circle
    # Upper slopes
    taper=0.95,       # lower = fat and round, higher = pulls in faster
    crags=0.32,       # big vertical ribs and gullies: 0 = none
    lumps=0.22,       # smaller bulges and dents: 0 = none
    # Jagged underside
    spikes=0.75,      # raggedness: 0 = smooth cone, 1 = very jagged
    strata=0.6,       # broken rock ledges: 0 = none, 1 = hard steps
    layers=9,         # number of ledge levels
    # Where slopes turn into underside (0 = rim, 1 = tip)
    blend_start=0.2,
    blend_end=0.45,
    # Detail
    segments=128,     # points around each ring
    rings=48,         # rings from center to rim, on each side
)
SCALE = 0.01          # cm to m


def sky_island(seed, radius, depth, top_height, coast, taper, crags, lumps,
               spikes, strata, layers, blend_start, blend_end, segments, rings):
    """Return (points, triangles, is_top) in Unreal-style coords, cm."""
    M = 0xFFFFFFFF

    def lerp(a, b, t):
        return a + (b - a) * t

    def smooth(a, b, x):
        t = min(1.0, max(0.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)

    def rand(x, y):
        h = ((x * 374761393) ^ (y * 668265263) ^ (seed * 1274126177)) & M
        h = ((h ^ (h >> 13)) * 1103515245) & M
        return (h ^ (h >> 16)) / M

    def noise(x, y):
        ix, iy = math.floor(x), math.floor(y)
        u, v = smooth(0, 1, x - ix), smooth(0, 1, y - iy)
        return lerp(lerp(rand(ix, iy), rand(ix + 1, iy), u),
                    lerp(rand(ix, iy + 1), rand(ix + 1, iy + 1), u), v)

    def fbm(x, y):
        return (noise(x, y) * 4 + noise(x * 2 + 17, y * 2 + 17) * 2
                + noise(x * 4 + 41, y * 4 + 41)) / 7

    def noise3(x, y, z):
        iz = math.floor(z)
        w = smooth(0, 1, z - iz)
        return lerp(noise(x + iz * 37, y + iz * 59),
                    noise(x + iz * 37 + 37, y + iz * 59 + 59), w)

    # ---------- the formula ----------
    def rim(a):
        return radius * (1 + coast * (
            2 * fbm(math.cos(a) * 1.6 + 50, math.sin(a) * 1.6 + 50) - 1))

    def top_z(x, y, t):
        return (top_height * fbm(x / radius * 2 + 90, y / radius * 2 + 90)
                * (1 - smooth(0.7, 1, t)))

    def slope(a, s):
        # s = 0 at the rim, 1 at the tip. Works down in height and asks "how wide
        # is the rock here?", so steep walls stay clean instead of stretching.
        z = -depth * s
        width = (1 - s) ** taper * (1 - 0.25 * smooth(0.12, 0.5, s) * (1 - s))
        # The coastline shape fades out on the way down
        r = lerp(rim(a), radius, smooth(0.1, 0.9, s)) * width
        nx, ny, nz = r * math.cos(a) / radius, r * math.sin(a) / radius, z / radius
        big = 1 - abs(2 * noise3(nx * 2.6 + 130, ny * 2.6 + 130, nz * 0.9 + 9) - 1)
        small = noise3(nx * 6 + 210, ny * 6 + 210, nz * 3.5 + 20)
        rough = crags * (big - 0.6) + lumps * (small - 0.5)
        r *= 1 + rough * smooth(0, 0.15, s)  # no displacement at the rim
        return r * math.cos(a), r * math.sin(a), z

    def ridge(x, y):
        return 1 - abs(2 * fbm(x, y) - 1)

    def profile(t, rough=1.0):
        return 0.22 * (1 - t ** 10) + 0.78 * (1 - t) ** 1.5 * rough

    def underside(a, t):
        # t = 1 at the rim, 0 at the center. Asks "how deep is the rock here?",
        # which is what makes the hanging spikes and broken ledges.
        x, y = t * rim(a) * math.cos(a), t * rim(a) * math.sin(a)
        n = ridge(x / radius * 3 + 130, y / radius * 3 + 130)
        d = profile(t, lerp(1, 0.35 + 1.1 * n ** 2, spikes)) * layers
        stepped = math.floor(d) + smooth(0.25, 0.75, d - math.floor(d))
        return x, y, -depth * lerp(d, stepped, strata) / layers

    def rock(a, s, t):
        w = smooth(blend_start, blend_end, s)
        if w <= 0:
            return slope(a, s)
        if w >= 1:
            return underside(a, t)
        return tuple(lerp(p, q, w) for p, q in zip(slope(a, s), underside(a, t)))

    # ---------- points ----------
    points = [(0.0, 0.0, top_z(0, 0, 0))]

    for i in range(1, rings + 1):         # center out to the rim
        t = math.sin(i / rings * math.pi / 2)
        for k in range(segments):
            a = k / segments * math.pi * 2
            x, y = t * rim(a) * math.cos(a), t * rim(a) * math.sin(a)
            points.append((x, y, 0.0 if i == rings else top_z(x, y, t)))
    for i in range(1, rings):             # rim down to the tip
        t = math.sin((rings - i) / rings * math.pi / 2)
        for k in range(segments):
            points.append(rock(k / segments * math.pi * 2, profile(t), t))
    points.append(rock(0, 1, 0))

    # ---------- triangles ----------
    triangles, is_top = [], []
    ring_count, last = rings * 2 - 1, len(points) - 1

    def vid(r, s):
        return 1 + r * segments + s % segments

    for s in range(segments):
        triangles.append((0, vid(0, s + 1), vid(0, s)))
        is_top.append(True)
        for r in range(ring_count - 1):
            a, b = vid(r, s), vid(r, s + 1)
            c, d = vid(r + 1, s), vid(r + 1, s + 1)
            triangles += [(a, b, c), (b, d, c)]
            is_top += [r < rings - 1] * 2
        triangles.append((last, vid(ring_count - 1, s), vid(ring_count - 1, s + 1)))
        is_top.append(False)
    return points, triangles, is_top


def plan_caves(bvh):
    """Pick random caverns and the paths that link them. Meters, Z up.
    Returns (rooms, paths). A room is (x, y, floor_z, radius, height);
    a path is a list of floor points."""
    from mathutils import Vector
    rng = random.Random(islandSeed * 7919 + 13)
    size, width = cavernSize * SCALE, tunnelWidth * SCALE
    steep = math.tan(math.radians(rampAngle))
    wall = 1.2                                   # thinnest rock allowed, meters

    def solid(p, gap):
        hit, normal, _, dist = bvh.find_nearest(p)
        return (hit - p).dot(normal) > 0 and dist >= gap

    def room_fits(room):
        x, y, z, rad, h = room
        return all(solid(Vector((x + rad * k * math.cos(a), y + rad * k * math.sin(a), z + h * up)), wall)
                   for a in (n * math.pi / 6 for n in range(12))
                   for k, up in ((0.95, 0.0), (1.0, 0.35), (0.5, 1.0)))

    def tunnel_fits(path, skip, near_exit=0):
        body = path[:len(path) - near_exit] if near_exit else path
        for p in body:
            if not solid(p + Vector((0, 0, width / 2)), width / 2 + wall * 0.6):
                return False
        for p in path:                           # do not break into other caverns
            for q in rooms:
                if q in skip:
                    continue
                if (math.hypot(p.x - q[0], p.y - q[1]) < q[3] + width / 2 + 0.5
                        and p.z < q[2] + q[4] + 0.8 and p.z + width > q[2] - 0.8):
                    return False
        return True

    def line(points, step=0.5):
        out = [points[0]]
        for a, b in zip(points, points[1:]):
            n = max(1, int((b - a).length / step))
            out += [a.lerp(b, k / n) for k in range(1, n + 1)]
        return out

    def link(a, b):
        """Flat inside each cavern, one steady ramp between them."""
        pa, pb = Vector(a[:3]), Vector(b[:3])
        flat = Vector((pb.x - pa.x, pb.y - pa.y, 0))
        gap = flat.length - 0.8 * (a[3] + b[3])
        if gap < 1.5 or abs(pb.z - pa.z) > steep * gap:
            return None
        d = flat.normalized()
        return line([pa, pa + d * a[3] * 0.8, pb - d * b[3] * 0.8, pb])

    def ramp_up(room):
        """From a cavern floor up through the grass."""
        a = rng.uniform(0, math.tau)
        d = Vector((math.cos(a), math.sin(a), 0))
        start = Vector(room[:3])
        foot = start + d * room[3] * 0.8
        run = -room[2] / (steep * rng.uniform(0.8, 1.0))
        exit_ = foot + d * run - Vector((0, 0, room[2]))
        # The whole opening must stay on the grass, away from the rim
        for side in (-1, 0, 1):
            q = exit_ + Vector((-d.y, d.x, 0)) * side * width + d * 1.5
            if not solid(Vector((q.x, q.y, -1.0)), 0.9):
                return None
        path = line([start, foot, exit_, exit_ + (exit_ - foot).normalized() * 5])
        climb = sum(p.z > -width - wall for p in path)
        return path if tunnel_fits(path, [room], climb) else None

    def mouth(room):
        """From a cavern out through the cliff."""
        a = rng.uniform(0, math.tau)
        d = Vector((math.cos(a), math.sin(a), rng.uniform(-0.1, 0.8) * steep))
        start = Vector(room[:3])
        foot = start + Vector((d.x, d.y, 0)) * room[3] * 0.8
        hit, normal, _, dist = bvh.ray_cast(foot + Vector((0, 0, width / 2)), d.normalized(), 40)
        if hit is None or not 2 < dist < 13 or hit.z > -width - 0.5:
            return None
        end = foot + d.normalized() * (dist + 4)
        path = line([start, foot, end])
        near = int((4 + width) / 0.5) + 2
        return path if tunnel_fits(path, [room], near) else None

    rooms, paths = [], []
    for wanted in range(cavernCount, 0, -1):     # drop a cavern if they cannot all fit
        for _ in range(60):
            rooms, paths = [], []
            for n in range(wanted):
                for _ in range(150):
                    rad = size * rng.uniform(0.75, 1.2)
                    h = min(rad * 0.95, 1.2 * width) * rng.uniform(0.95, 1.2)
                    if n == 0:
                        z = -(h + rng.uniform(1.8, 3.0))
                    else:
                        z = rooms[-1][2] - rng.uniform(1.0, 3.5)
                    reach, a = radius_m() * 0.6 * math.sqrt(rng.random()), rng.uniform(0, math.tau)
                    room = (reach * math.cos(a), reach * math.sin(a), z, rad, h)
                    if not room_fits(room) or any(
                            math.hypot(room[0] - q[0], room[1] - q[1]) < rad + q[3] + 1
                            and z + h + 1 > q[2] for q in rooms):
                        continue
                    if n:
                        path = link(rooms[-1], room)
                        if not path or not tunnel_fits(path, [rooms[-1]]):
                            continue
                        paths.append(path)
                    rooms.append(room)
                    break
                else:
                    break
            if len(rooms) < wanted:
                continue
            up = next(filter(None, (ramp_up(rooms[0]) for _ in range(80))), None)
            if up is None:
                continue
            paths.append(up)
            for n in range(caveMouths):
                order = [rooms[(wanted - 1 - n) % wanted]] + rooms
                out = next(filter(None, (mouth(q) for q in order for _ in range(40))), None)
                if out:
                    paths.append(out)
            return rooms, paths
    return [], []


def radius_m():
    return SETTINGS["radius"] * SCALE


def cave_mesh(rooms, paths):
    """One watertight mesh of all the empty space to carve out."""
    import bpy
    import bmesh
    from mathutils import Vector, noise

    bm = bmesh.new()
    for x, y, z, rad, h in rooms:                # dome with a flat floor
        ball = bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)["verts"]
        for v in ball:
            wob = 1 + 0.16 * noise.noise(v.co * 1.7 + Vector((x, y, z)))
            up = max(v.co.z, -0.25)
            v.co = Vector((x + v.co.x * rad * wob, y + v.co.y * rad * wob,
                           z + (up + 0.25) / 1.25 * h))
    w = tunnelWidth * SCALE / 2                  # arch with a flat floor
    arch = [(-w, 0), (w, 0), (w * 1.05, w * 0.9), (w * 0.75, w * 1.6), (0, w * 1.95),
            (-w * 0.75, w * 1.6), (-w * 1.05, w * 0.9)]
    for path in paths:
        flat = path[-1] - path[0]
        side = Vector((flat.y, -flat.x, 0)).normalized()
        loops = [[bm.verts.new(p + side * u + Vector((0, 0, v))) for u, v in arch] for p in path]
        for a, b in zip(loops, loops[1:]):
            for k in range(len(arch)):
                j = (k + 1) % len(arch)
                bm.faces.new((a[k], a[j], b[j], b[k]))
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    raw = bpy.data.meshes.new("SkyIsland_CaveRaw")
    bm.to_mesh(raw)
    bm.free()

    mesh = melt(raw, 4)

    # Voronoi walls and ceiling: plates push in, cracks cut back into the rock.
    # Floors are left alone so they stay walkable.
    mesh.update()
    shift = Vector((islandSeed * 3.17 % 100, islandSeed * 5.71 % 100, 0))
    cell, deep = voronoiSize * SCALE, voronoiDepth * SCALE

    def plate(v):
        near, second = noise.voronoi(v.co / cell + shift)[0][:2]
        t = min(1.0, (second - near) / 0.4)      # 0 in a crack, 1 on a plate
        t = t * t * (3 - 2 * t)
        wallness = min(1.0, max(0.0, (v.normal.z + 0.75) / 0.35))
        return v.co + v.normal * deep * (0.6 - t) * wallness

    moves = [plate(v) for v in mesh.vertices]
    for v, co in zip(mesh.vertices, moves):
        v.co = co
    mesh.update()
    return melt(mesh, 2)                         # cleans up folds inside the cracks


def melt(mesh, smoothing):
    """Voxel remesh: fuses overlapping pieces into one clean shape."""
    import bpy
    obj = bpy.data.objects.new("SkyIsland_Temp", mesh)
    bpy.context.collection.objects.link(obj)
    mod = obj.modifiers.new("Merge", "REMESH")
    mod.mode, mod.voxel_size = "VOXEL", 0.2
    soft = obj.modifiers.new("Soften", "SMOOTH")
    soft.factor, soft.iterations = 0.5, smoothing
    result = bake(obj, "SkyIsland_Cave")
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    result.update()
    return result


def drop_crumbs(mesh):
    """Remove tiny loose bits of rock left floating by the carve."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    seen, pieces = set(), []
    for start in bm.verts:
        if start in seen:
            continue
        seen.add(start)
        piece, todo = [], [start]
        while todo:
            v = todo.pop()
            piece.append(v)
            for edge in v.link_edges:
                other = edge.other_vert(v)
                if other not in seen:
                    seen.add(other)
                    todo.append(other)
        pieces.append(piece)
    biggest = max(map(len, pieces))
    loose = [v for p in pieces if len(p) < biggest * 0.02 for v in p]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(mesh)
    bm.free()


def bake(obj, name):
    """Apply an object's modifiers and return the result as a new mesh."""
    import bpy
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    mesh.name = name
    return mesh


def carve_caves(obj, materials):
    import bpy
    from mathutils.bvhtree import BVHTree
    solid = obj.data
    bvh = BVHTree.FromPolygons([v.co.copy() for v in solid.vertices],
                               [tuple(p.vertices) for p in solid.polygons])
    rooms, paths = plan_caves(bvh)
    if not rooms:
        print("SkyIsland: no room for caverns. Try another seed or a smaller cavernSize.")
        return
    cave = cave_mesh(rooms, paths)
    for mat in materials:
        cave.materials.append(mat)
    for poly in cave.polygons:
        poly.material_index = 2
    cutter = bpy.data.objects.new("SkyIsland_Cutter", cave)
    bpy.context.collection.objects.link(cutter)
    mod = obj.modifiers.new("Caves", "BOOLEAN")
    mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cutter
    carved = bake(obj, "SkyIsland")
    drop_crumbs(carved)
    obj.modifiers.remove(mod)
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(cave)
    obj.data = carved
    bpy.data.meshes.remove(solid)
    print(f"SkyIsland: seed {islandSeed}, {len(rooms)} caverns, {len(paths)} tunnels")


def build_in_blender():
    import bpy

    points, triangles, is_top = sky_island(**SETTINGS)
    # Unreal is left-handed and Blender is right-handed, so Y is flipped.
    verts = [(x * SCALE, -y * SCALE, z * SCALE) for x, y, z in points]

    mesh = bpy.data.meshes.new("SkyIsland")
    mesh.from_pydata(verts, [], triangles)

    materials = []
    for name, color in (("SkyIsland_Grass", (0.16, 0.50, 0.09, 1)),
                        ("SkyIsland_Rock", (0.30, 0.18, 0.11, 1)),
                        ("SkyIsland_Cave", (0.17, 0.12, 0.10, 1))):
        mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.diffuse_color = color          # Solid view, with Color set to Material
        mat.roughness = 0.9                # no plastic shine in Solid view
        mat.use_nodes = True
        for node in mat.node_tree.nodes:   # Material Preview and Rendered views
            if node.type == "BSDF_PRINCIPLED":
                node.inputs["Base Color"].default_value = color
                node.inputs["Roughness"].default_value = 0.9
        mesh.materials.append(mat)
        materials.append(mat)
    for poly, top in zip(mesh.polygons, is_top):
        poly.material_index = 0 if top else 1

    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new("SkyIsland", mesh)
    bpy.context.collection.objects.link(obj)
    if cavernCount > 0:
        carve_caves(obj, materials)

    # One lighting style, with a hard line wherever grass, rock and cave meet
    mesh = obj.data
    seen = {}
    for poly in mesh.polygons:
        poly.use_smooth = smoothShading
        for key in poly.edge_keys:
            seen.setdefault(key, set()).add(poly.material_index)
    for edge in mesh.edges:
        edge.use_edge_sharp = len(seen.get(edge.key, ())) > 1
    mesh.update()
    return obj


if __name__ == "__main__":
    build_in_blender()