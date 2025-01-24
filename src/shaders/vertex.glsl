varying vec2 vUv;
uniform vec3 axisPosition;
uniform float aspectRatio;
uniform float uAngle;
uniform float blendFactor;
uniform float progress;

vec3 rotateZ(vec3 v,float angle){
    float cosTheta=cos(angle);
    float sinTheta=sin(angle);
    return vec3(
        cosTheta*v.x-sinTheta*v.y,
        sinTheta*v.x+cosTheta*v.y,
        v.z
    );
}

void main(){
    vUv=uv;
    
    vec3 axis=vec3(0,1,0);
    float initialZRotation=radians(uAngle);
    
    vec3 rotatedPosition=rotateZ(position,initialZRotation);
    float lengthOfArc=rotatedPosition.x-axisPosition.x;
    float angleOfArc=lengthOfArc/axisPosition.z;
    rotatedPosition.x=0.;
    rotatedPosition.z=-axisPosition.z;
    float cosTheta=cos(-angleOfArc);
    float sinTheta=sin(-angleOfArc);
    vec3 bentPosition=vec3(
        cosTheta*rotatedPosition.x-sinTheta*rotatedPosition.z,
        rotatedPosition.y,
        sinTheta*rotatedPosition.x+cosTheta*rotatedPosition.z
    )+axisPosition;
    
    vec3 p=position;
    p.x*=-1.;
    vec3 finalPosition=mix(bentPosition,p,blendFactor);
    
    if(aspectRatio<.75){
        
        float f=finalPosition.x*1./aspectRatio;
        f=finalPosition.x;
        
        finalPosition.x=mix(finalPosition.x,f,progress);
    }
    
    gl_Position=projectionMatrix*modelViewMatrix*vec4(finalPosition,1.);
}