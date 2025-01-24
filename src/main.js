import './styles.css'
import vertexShader from './shaders/vertex.glsl'
import fragmentShader from './shaders/fragment.glsl'
import { gsap } from 'gsap'
import * as THREE from 'three'
import VirtualScroll from 'virtual-scroll'

const COLORS = ["#B32C05", "#304443", "#353454", "#7E3C48"]
let selectedIndex = -1

const lerp = (start, end, t) => start * (1 - t) + end * t

const createTextureFromImage = (url, width, height, devicePixelRatio) => {
  return new Promise(resolve => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    canvas.width = width * devicePixelRatio
    canvas.height = height * devicePixelRatio

    const image = new Image()
    image.onload = () => {
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const texture = new THREE.Texture(canvas)
      texture.needsUpdate = true
      resolve(texture)
    }
    image.src = url
  })
}

class Poster {
  constructor({
    posterUrl,
    distance,
    baseDistance,
    angle,
    intRotationY,
    index,
    borderColor,
    photoUrl,
    logoTexture
  }) {
    this.index = index
    this.distance = distance
    this.baseDistance = baseDistance
    this.angle = angle
    this.posterUrl = posterUrl
    this.photoUrl = photoUrl
    this.intRotationY = intRotationY ?? 0
    this.borderColor = new THREE.Color(borderColor ?? 0)
    this.blendFactor = 0
    this.progress = 0
    this.logoTexture = logoTexture
    this.video = null
    this.isMobile = false
    this.hover = false
    this.posterMesh = null
    this.camera = null
    this.posterInitialPosition = new THREE.Vector3()
    this.pageProgress = 1
    this.planeGeometry = new THREE.PlaneGeometry(300 * 0.08, 400 * 0.08, 40, 40)
    this.cylinderGeometry = new THREE.CylinderGeometry(200 * 0.08, 200 * 0.08, 400 * 0.08)
    this.cachedTexture = null // Cache for posterTexture
    this.cachedVideoTexture = null // Cache for videoTexture
  }

  async init(videoId) {
    const { distance, angle } = this
    const windowWidth = window.innerWidth

    // Load or reuse poster texture
    let posterTexture
    if (!this.cachedTexture) {
      this.cachedTexture = await createTextureFromImage(
        this.posterUrl,
        windowWidth,
        windowWidth * this.planeGeometry.parameters.height / this.planeGeometry.parameters.width,
        window.devicePixelRatio
      )
    }
    posterTexture = this.cachedTexture

    // Load or reuse video texture
    let videoTexture
    if (!this.cachedVideoTexture) {
      this.video = document.createElement('video')
      this.video.src = `/video/${videoId}.mp4`
      this.cachedVideoTexture = new THREE.VideoTexture(this.video)
    }
    videoTexture = this.cachedVideoTexture

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        axisPosition: { value: new THREE.Vector3(0, 0, distance) },
        aspectRatio: { value: window.aspectRatio() },
        blendFactor: { value: 0 },
        progress: { value: 0 },
        borderColor: { value: this.borderColor },
        posterTexture: { value: posterTexture },
        logoTexture: { value: this.logoTexture },
        posterHoverProgress: { value: 0 },
        windowWidth: { value: windowWidth },
        photoTexture: { value: videoTexture },
        showBorder: { value: false },
        uAngle: { value: angle },
      },
      transparent: true,
      side: 2,
    })

    const planeMesh = new THREE.Mesh(this.planeGeometry, material)
    planeMesh.rotation.y = THREE.MathUtils.degToRad(-90 - this.intRotationY)
    planeMesh._initialY = planeMesh.rotation.y
    planeMesh._quaternionBase = new THREE.Quaternion().copy(planeMesh.quaternion)

    const cylinderMaterial = new THREE.MeshBasicMaterial({
      color: 0,
      transparent: true,
      opacity: 0,
      alphaTest: 0.5,
    })

    const cylinderMesh = new THREE.Mesh(this.cylinderGeometry, cylinderMaterial)
    planeMesh.add(cylinderMesh)
    cylinderMesh.name = 'poster'
    cylinderMesh.index = this.index
    this.posterMesh = planeMesh

    const baseDistance = this.baseDistance + this.index * 0.1
    this.posterMesh.position.x = baseDistance * Math.cos(Math.PI * 2 * this.intRotationY / 360)
    this.posterMesh.position.z = baseDistance * Math.sin(Math.PI * 2 * this.intRotationY / 360)
    this.posterInitialPosition.x = this.posterMesh.position.x
    this.posterInitialPosition.z = this.posterMesh.position.z

    return this.posterMesh
  }

  hoverPoster(hover = true) {
    this.hover = hover
    if (this.hoverAnimation) this.hoverAnimation.kill()
    if (this.positionAnimation) this.positionAnimation.kill()

    this.posterMesh.layers.set(hover ? 1 : 0)
    if (hover) {
      this.video?.play()
      this.hoverAnimation = gsap.to(this.posterMesh.material.uniforms.blendFactor, {
        value: this.isMobile ? 1.1 : 2,
        ease: 'power2.inOut',
        duration: 1,
      })
      this.positionAnimation = gsap.to(this.posterMesh.position, { y: 7 })
    } else {
      this.video?.pause()
      this.positionAnimation = gsap.to('._', {
        ease: 'power3.inOut',
        duration: 3,
        onUpdate: () => {
          this.pageProgress = this.positionAnimation.progress()
        },
      })
      this.pageProgress = 0
      gsap.to(this.posterMesh.material.uniforms.blendFactor, {
        value: 0,
        ease: 'power.inOut',
        duration: 1,
      })
      gsap.to(this.posterMesh.position, {
        x: this.posterInitialPosition.x,
        y: this.posterInitialPosition.y,
        z: this.posterInitialPosition.z,
      })
    }
  }

  update(isAnimating, camera, group) {
    this.camera = camera
    this.group = group

    const distance = this.distance + this.index * 0.1
    const targetPosition = new THREE.Vector3()
    targetPosition.x = distance * Math.cos(Math.PI * 2 * this.intRotationY / 360)
    targetPosition.z = distance * Math.sin(Math.PI * 2 * this.intRotationY / 360)

    this.posterMesh.position.x = lerp(this.posterMesh.position.x || 0, targetPosition.x, this.pageProgress)
    this.posterMesh.position.z = lerp(this.posterMesh.position.z || 0, targetPosition.z, this.pageProgress)

    PopPoster(this.posterMesh, this.camera, this.hover, this.posterMesh.material.uniforms.blendFactor.value)

    if (this.posterMesh.material.uniforms) {
      this.posterMesh.material.uniforms.axisPosition.value.z = distance
      this.posterMesh.material.uniforms.uAngle.value = this.angle
      this.posterMesh.material.uniforms.windowWidth.value = window.innerWidth

      if (isAnimating) {
        if (this.camera.aspect < 0.75) {
          const scale = lerp(1, 1.55, this.progress)
          this.posterMesh.scale.set(scale, scale, 1)
        }
        this.posterMesh.material.uniforms.blendFactor.value = lerp(
          this.posterMesh.material.uniforms.blendFactor.value,
          this.blendFactor,
          this.pageProgress
        )
        this.posterMesh.material.uniforms.progress.value = lerp(
          this.posterMesh.material.uniforms.progress.value,
          this.progress,
          this.pageProgress
        )
      }

      this.posterMesh.material.uniforms.aspectRatio.value = this.camera.aspect
    }
  }
}

function PopPoster(poster, camera, isHovered, blendFactor) {
  const cameraWorldPosition = new THREE.Vector3()
  camera.getWorldPosition(cameraWorldPosition)

  const posterWorldPosition = new THREE.Vector3()
  poster.getWorldPosition(posterWorldPosition)

  const direction = new THREE.Vector3()
  direction.subVectors(cameraWorldPosition, posterWorldPosition).normalize()

  const lookAtMatrix = new THREE.Matrix4()
  lookAtMatrix.lookAt(cameraWorldPosition, posterWorldPosition, poster.up)

  const lookAtQuaternion = new THREE.Quaternion()
  lookAtQuaternion.setFromRotationMatrix(lookAtMatrix)

  const parentWorldQuaternion = new THREE.Quaternion()
  poster.parent.getWorldQuaternion(parentWorldQuaternion)
  parentWorldQuaternion.invert()

  const rotation180Y = new THREE.Quaternion()
  rotation180Y.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)

  lookAtQuaternion.multiply(rotation180Y)

  const finalQuaternion = new THREE.Quaternion().copy(parentWorldQuaternion).multiply(lookAtQuaternion)

  poster.quaternion.slerp(isHovered ? finalQuaternion : poster._quaternionBase, lerp(0.01, 0.1, blendFactor))
}

function initScene({ colors, selectedIndex, slugs, }) {

  const canvas = document.getElementById("canvas-container")

  let isMobileOrTablet = false

  window.stopRender = false

  let isAnimating = false

  let isPosterSelected = false

  window.setSelected = (selected) => { isPosterSelected = selected }

  let isHovered = false, scrollDelta = 0, scrollPosition = 0, scrollValue = 0

  const initialMousePosition = { x: 0.5, y: 0.5 }

  const mousePosition = { x: 0.5, y: 0.5 }

  let currentMousePosition = initialMousePosition

  let animationProgress = { value: 0 }

  const getHeight = () => canvas.getBoundingClientRect().height
  const getAspectRatio = () => window.innerWidth / getHeight()
  window.aspectRatio = () => getAspectRatio
  const getAspect = () => getAspectRatio() * 2.07

  const camera = new THREE.PerspectiveCamera(45, getAspectRatio(), 0.1, 1000)
  camera.updateProjectionMatrix()
  camera.basePosition = new THREE.Vector3().add(new THREE.Vector3(0, -15, 100))
  camera.position.add(camera.basePosition)

  const scene = new THREE.Scene()
  const renderer = new THREE.WebGLRenderer({ antialias: false })

  renderer.setSize(window.innerWidth, getHeight())
  renderer.setAnimationLoop(animate)
  canvas.appendChild(renderer.domElement)

  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setClearAlpha(0)
  renderer.autoClear = false
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1), new THREE.MeshBasicMaterial()))

  const group = new THREE.Group()
  scene.add(group)

  const groupB = new THREE.Group()
  groupB.animatedRotationY = THREE.MathUtils.degToRad(360 * 2)
  group.add(groupB)

  let groupRotation = new THREE.Vector3(THREE.MathUtils.degToRad(25), THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(15))
  group.rotation.set(groupRotation.x, groupRotation.y, groupRotation.z)
  const planeGeometry = new THREE.PlaneGeometry(1000, 1000)
  const planeMaterial = new THREE.MeshBasicMaterial({ color: 238, transparent: true, opacity: 0, alphaTest: 0.01 })
  const plane = new THREE.Mesh(planeGeometry, planeMaterial)
  plane.rotation.set(groupRotation.x, 0, groupRotation.z)
  plane.position.z = 20
  scene.add(plane)

  let totalItems = 8
  let baseDistance = 40
  const logoTexture = new THREE.TextureLoader().load("./images/logo.png")

  async function createPosters() {
    for (let index = 1; index <= totalItems; index++) {
      const adjustedIndex = [1, 2, 3, 4, 1, 2, 3, 4][index - 1]
      const borderColor = colors[adjustedIndex - 1]

      const posterObject = new Poster({
        posterUrl: `./images/p${adjustedIndex}.svg`,
        photoUrl: `./images/poster-${adjustedIndex}.jpg`,
        baseDistance: baseDistance,
        intRotationY: (index * 360) / totalItems,
        index: index - 1,
        borderColor: borderColor,
        logoTexture: logoTexture
      })

      const posterGroup = await posterObject.init(slugs[adjustedIndex - 1])
      posterGroup.poster = posterObject
      posterGroup._distance = baseDistance
      posterGroup.color = borderColor
      groupB.add(posterGroup)
    }
  }
  createPosters()

  const baseYPosition = -70

  window.addEventListener('resize', handleResize)

  let canvasRect = canvas.getBoundingClientRect()
  let canvasSize = { width: canvasRect.width, height: canvasRect.height }
  let resizeTimeout

  function handleResize() {
    resizeTimeout && clearTimeout(resizeTimeout)
    resizeTimeout = setTimeout(onResize, 300)
  }

  function onResize() {
    canvasRect = canvas.getBoundingClientRect()
    const heightDiff = Math.abs(canvasRect.height - canvasSize.height)
    const widthDiff = Math.abs(canvasRect.width - canvasSize.width)

    if (heightDiff >= 40 || widthDiff >= 40 || (canvasRect.width !== canvasSize.width && canvasRect.height !== canvasSize.height)) {
      camera.aspect = getAspectRatio()
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, getHeight())
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

      if (groupB.children[selectedIndex]?.scale && isPosterSelected) {
        const aspectRatioValue = getAspect()
        groupB.children[selectedIndex].scale.set(aspectRatioValue, aspectRatioValue, aspectRatioValue)
      }

      canvasSize = {
        width: canvasRect.width,
        height: canvasRect.height,
      }
    }
  }

  let cameraLerpFactor = 0.7
  let cameraEaseFactor = 18

  function updateCameraPosition() {
    const mouseX = isMobileOrTablet ? 0 : mousePosition.x
    const mouseY = isMobileOrTablet ? 0 : mousePosition.y

    camera.position.x += lerp(mouseX, 0, animationProgress.value) * cameraLerpFactor - (camera.position.x - camera.basePosition.x) / cameraEaseFactor
    camera.position.y += lerp(mouseY, 0, animationProgress.value) * -cameraLerpFactor - (camera.position.y - camera.basePosition.y) / cameraEaseFactor
    camera.position.z = camera.basePosition.z
    camera.lookAt(new THREE.Vector3(0, camera.basePosition.y, 0))
  }

  const raycaster = new THREE.Raycaster()
  const mouse = new THREE.Vector2(0, -0.5)
  let previousState = [selectedIndex, isHovered]

  function getIntersectedObject(mouse) {
    raycaster.setFromCamera(mouse, camera)
    const intersects = raycaster.intersectObjects(scene.children)
    return intersects[0] && intersects[0].object.name.startsWith('poster') && !isPosterSelected ? (selectedIndex = intersects[0].object.index, true) : false
  }

  function updateHoverState() {
    if (isPosterSelected) return

    let intersected = getIntersectedObject(mouse)

    if (previousState[0] !== selectedIndex || previousState[1] !== intersected) {
      if (previousState[0] !== selectedIndex) {
        groupB.children[previousState[0]]?.poster.hoverPoster(false)
      }

      if (previousState[0] === selectedIndex && previousState[1] !== intersected && !intersected) {
        groupB.children[selectedIndex]?.poster.hoverPoster(false)
      }

      if (intersected) {
        groupB.children[selectedIndex]?.poster.hoverPoster(true)
      }

      previousState = [selectedIndex, intersected]
      isHovered = intersected
    }
  }

  function animate() {
    if (window.stopRender) return
    const mouseX = lerp(currentMousePosition.x, mousePosition.x, 0.1)
    currentMousePosition.x = mouseX
    const mouseY = lerp(currentMousePosition.y, mousePosition.y, 0.001)
    currentMousePosition.y = mouseY

    if (scrollPosition === scrollDelta && Math.abs(scrollDelta) > 0) {
      scrollDelta = 0
    }
    scrollPosition = scrollDelta

    const scrollValueLerp = lerp(scrollValue, scrollDelta * 2, 0.01)
    scrollValue = scrollValueLerp

    for (let i in groupB.children) {
      const poster = groupB.children[i].poster
      poster.update(isPosterSelected, camera, group)
      poster.angle = mouseX * 10 - (-scrollValue / 10 - 10)
      poster.distance = Math.max(5, groupB.children[i]._distance + lerp(Math.abs(scrollValue) / 25, 0, animationProgress.value))
    }

    if (groupB.children[selectedIndex]?.position && isPosterSelected) {
      const aspectRatioValue = 24 * getAspect()
      let posterHeight = 300 * 0.08 * getAspect()
      if (camera.aspect < 0.75) {
        posterHeight /= camera.aspect
      } else {
        posterHeight *= 1.333
      }
      const posterWidth = aspectRatioValue / camera.aspect
      let yOffset = (posterHeight - posterWidth) / 2 + baseYPosition
      yOffset = -yOffset + scrollValue / getHeight() * 16.4 * 3
      groupB.children[selectedIndex].position.y = lerp(groupB.children[selectedIndex].position.y, lerp(0, yOffset, animationProgress.value), animationProgress.value)
    }

    groupB.rotation.y = lerp(groupB.rotation.y, (groupB.scrollRotationY ?? 0) + (parseFloat(groupB.animatedRotationY) || 0), 0.06)
    updateHoverState()
    updateCameraPosition()
    camera.layers.set(0)
    renderer.render(scene, camera)
    camera.layers.set(1)
    renderer.clearDepth()
    renderer.render(scene, camera)
  }

  document.body.addEventListener('mousemove', handleMouseMove)

  function handleMouseMove(event) {
    if (!isAnimating && !isMobileOrTablet) {
      mousePosition.x = event.x / window.innerWidth * 2 - 1
      mousePosition.y = event.y / getHeight() * 2 - 1
      mouse.x = mousePosition.x
      mouse.y = -mousePosition.y
    }
  }

  const scrollHandler = new VirtualScroll({
    touchMultiplier: 25,
  })

  let scrollDeltaValue = 0, scrollRotation = 0

  scrollHandler.on((event) => {
    if (isAnimating) return

    let delta = (event.y - event.x) / 20000
    groupB.scrollRotationY = lerp(-THREE.MathUtils.degToRad(delta - scrollDeltaValue) * 360, scrollRotation, 0.001)
    scrollRotation = groupB.scrollRotationY
    scrollDelta = event.deltaY
    delta = -THREE.MathUtils.radToDeg(groupB.rotation.y) / 360
    let index = Math.floor(delta / (1 / totalItems))
    if (index < 0) {
      index = Math.abs(index)
      index = 10000 * totalItems - index
    }
    const cycle = Math.floor(index / totalItems)
    if (index >= totalItems) index -= cycle * totalItems
    index += 1
    selectedIndex = index
  })
}

initScene({
  colors: COLORS,
  selectedIndex,
  slugs: ["eat-marry-love", "la-storia", "wine-o-clock", "amour-getaway"],
})